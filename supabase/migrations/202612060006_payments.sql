create function public.change_cart(p_course uuid,p_add boolean) returns void language plpgsql security definer set search_path='' as $$
declare cart uuid;
begin
  if not ls_private.role('student') then raise exception 'Sign in to manage your cart'; end if;
  perform 1 from public.profiles where id=auth.uid() for update;
  insert into public.carts(user_id) values(auth.uid()) on conflict(user_id) do nothing;
  select id into cart from public.carts where user_id=auth.uid();
  if p_add then
    if ls_private.learns(p_course) then raise exception 'You already own this course'; end if;
    if not exists(select 1 from public.courses where id=p_course and published_version_id is not null and status<>'archived') then raise exception 'Course is unavailable'; end if;
    if (select count(*) from public.cart_items where cart_id=cart)>=30 then raise exception 'A cart can hold at most 30 courses'; end if;
    insert into public.cart_items(cart_id,course_id) values(cart,p_course) on conflict(cart_id,course_id) do nothing;
  else
    delete from public.cart_items where cart_id=cart and course_id=p_course;
  end if;
end $$;

create function public.begin_checkout() returns uuid language plpgsql security definer set search_path='' as $$
declare o uuid; amount bigint; money text; items int; valid int; currencies int;
begin
  if not ls_private.role('student') then raise exception 'Sign in to check out'; end if;
  perform 1 from public.profiles where id=auth.uid() for update;
  -- A pending session reserves the buyer's checkout until Stripe confirms its outcome.
  select id into o from public.orders where buyer_id=auth.uid() and status='pending' order by created_at desc limit 1;
  if o is not null then return o; end if;
  perform 1 from public.courses c join public.cart_items i on i.course_id=c.id
    join public.carts ca on ca.id=i.cart_id where ca.user_id=auth.uid() order by c.id for share of c;
  select count(*),count(v.id),sum(v.price_amount),min(v.currency),count(distinct v.currency)
  into items,valid,amount,money,currencies
  from public.carts ca join public.cart_items i on i.cart_id=ca.id
  join public.courses c on c.id=i.course_id
  left join public.course_versions v on v.id=c.published_version_id and c.status<>'archived' and not ls_private.learns(c.id)
  where ca.user_id=auth.uid();
  if items=0 or items<>valid then raise exception 'Remove unavailable courses before checkout'; end if;
  if currencies<>1 then raise exception 'Check out one currency at a time'; end if;
  insert into public.orders(buyer_id,total_amount,currency,expires_at) values(auth.uid(),amount,money,now()+interval '65 min') returning id into o;
  insert into public.order_items(order_id,course_id,version_id,course_title_snapshot,unit_price_amount,currency)
  select o,c.id,v.id,v.title,v.price_amount,v.currency from public.carts ca join public.cart_items i on i.cart_id=ca.id
    join public.courses c on c.id=i.course_id join public.course_versions v on v.id=c.published_version_id where ca.user_id=auth.uid();
  insert into public.payments(order_id,amount,currency) values(o,amount,money);
  return o;
end $$;

create function public.bind_checkout(p_order uuid,p_session text) returns void language plpgsql security definer set search_path='' as $$
begin
  update public.payments set stripe_checkout_session_id=p_session where order_id=p_order
    and (stripe_checkout_session_id is null or stripe_checkout_session_id=p_session);
  if not found then raise exception 'Checkout session mismatch'; end if;
end $$;

create function public.abandon_checkout(p_order uuid,p_buyer uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.orders where id=p_order and buyer_id=p_buyer and status='pending' and expires_at+interval '10 minutes'<now() for update;
  if found and exists(select 1 from public.payments where order_id=p_order and stripe_checkout_session_id is null) then
    update public.orders set status='cancelled' where id=p_order;
    update public.payments set status='cancelled' where order_id=p_order;
  end if;
end $$;

create function public.stripe_event(p_event text,p_type text,p_state text,p_order uuid default null,p_session text default null,
  p_intent text default null,p_amount bigint default null,p_currency text default null,p_refund_amount bigint default null)
returns void language plpgsql security definer set search_path='' as $$
declare o public.orders; p public.payments;
begin
  insert into public.stripe_webhook_events(event_id,event_type,processing_status) values(p_event,p_type,'processed')
  on conflict(event_id) do nothing;
  if not found then return; end if;
  if p_state='ignore' then
    update public.stripe_webhook_events set processing_status='ignored' where event_id=p_event;
    return;
  end if;
  if p_state='refunded' then
    select order_id into p_order from public.payments where stripe_payment_intent_id=p_intent;
  end if;
  select * into o from public.orders where id=p_order for update;
  if o.id is null or p_amount is distinct from o.total_amount or p_currency is distinct from o.currency then
    raise exception 'Order or payment amount could not be verified';
  end if;
  select * into p from public.payments where order_id=o.id for update;
  if p_state='refunded' then
    if p.stripe_payment_intent_id is distinct from p_intent or p.paid_at is null or p_refund_amount is null or p_refund_amount>o.total_amount or p_refund_amount<0 then
      raise exception 'Refund could not be verified';
    end if;
    if p_refund_amount<=p.refunded_amount then return; end if;
    if p_refund_amount=o.total_amount then
      update public.orders set status='refunded' where id=o.id;
      update public.payments set status='refunded',refunded_at=now(),refunded_amount=p_refund_amount where order_id=o.id;
      update public.enrollments set status='revoked',revoked_at=now()
        where order_item_id in (select id from public.order_items where order_id=o.id) and status<>'revoked';
    else
      update public.orders set status='partially_refunded' where id=o.id;
      update public.payments set status='partially_refunded',refunded_amount=p_refund_amount where order_id=o.id;
    end if;
    return;
  end if;
  if p_session is null or (p.stripe_checkout_session_id is not null and p.stripe_checkout_session_id<>p_session)
    or (p.stripe_payment_intent_id is not null and p_intent is not null and p.stripe_payment_intent_id<>p_intent) then
    raise exception 'Stripe identifiers do not match';
  end if;
  if o.status in ('paid','partially_refunded','refunded') then return; end if;
  update public.payments set stripe_checkout_session_id=p_session,
    stripe_payment_intent_id=coalesce(p_intent,stripe_payment_intent_id) where order_id=o.id;
  if p_state='waiting' then return; end if;
  if p_state in ('failed','cancelled') then
    if o.status='pending' then
      update public.orders set status=p_state::public.order_status where id=o.id;
      update public.payments set status=p_state::public.order_status where order_id=o.id;
    end if;
    return;
  end if;
  if p_state<>'paid' or p_intent is null then raise exception 'Unsupported payment state'; end if;
  if exists(select 1 from public.order_items i join public.enrollments e on e.course_id=i.course_id
    where i.order_id=o.id and e.student_id=o.buyer_id and e.status<>'revoked') then
    raise exception 'Payment conflicts with an existing enrollment';
  end if;
  update public.orders set status='paid' where id=o.id;
  update public.payments set status='paid',paid_at=now() where order_id=o.id;
  insert into public.enrollments(student_id,course_id,version_id,order_item_id)
    select o.buyer_id,course_id,version_id,id from public.order_items where order_id=o.id;
  delete from public.cart_items i using public.carts ca,public.order_items oi
    where i.cart_id=ca.id and ca.user_id=o.buyer_id and oi.order_id=o.id and oi.course_id=i.course_id;
end $$;

create function public.request_refund(p_order uuid) returns text language plpgsql security definer set search_path='' as $$
declare p public.payments;
begin
  if not ls_private.role('admin') then raise exception 'Access denied'; end if;
  perform 1 from public.orders where id=p_order and status='paid' for update;
  if not found then raise exception 'Only paid orders can be fully refunded'; end if;
  select * into p from public.payments where order_id=p_order for update;
  if p.stripe_payment_intent_id is null then raise exception 'Payment is missing a Stripe reference'; end if;
  if p.refund_requested_at is null then
    update public.payments set refund_requested_at=now(),refund_requested_by=auth.uid() where id=p.id;
    perform ls_private.audit('refund-requested','order',p_order);
  end if;
  return p.stripe_payment_intent_id;
end $$;

revoke execute on function public.change_cart(uuid,boolean),public.begin_checkout(),public.bind_checkout(uuid,text),
  public.abandon_checkout(uuid,uuid),public.stripe_event(text,text,text,uuid,text,text,bigint,text,bigint),public.request_refund(uuid)
  from public,anon,authenticated;
grant execute on function public.change_cart(uuid,boolean),public.begin_checkout(),public.request_refund(uuid) to authenticated;
grant execute on function public.bind_checkout(uuid,text),public.abandon_checkout(uuid,uuid),public.stripe_event(text,text,text,uuid,text,text,bigint,text,bigint) to service_role;
