import { test,expect } from '@playwright/test'

test('browses and filters the public catalogue',async({page})=>{
  await page.goto('/')
  await expect(page.getByRole('heading',{level:1})).toHaveText('Learn something that moves you forward.')
  await expect(page.getByRole('img',{name:'Learners working together around a table'})).toBeVisible()
  await page.getByRole('searchbox',{name:'Search courses'}).fill('SQL')
  await page.getByRole('button',{name:'Find courses'}).click()
  await expect(page).toHaveURL(/\/courses\?q=SQL/)
  await expect(page.getByRole('heading',{name:'Course catalogue'})).toBeVisible()
  await page.getByLabel('Difficulty').selectOption('beginner')
  await page.getByRole('button',{name:'Apply'}).click()
  await expect(page).toHaveURL(/level=beginner/)
  await expect(page.getByRole('heading',{name:'No courses found'})).toBeVisible()
})

test('redirects anonymous visitors from protected workspaces',async({page})=>{
  for (const route of ['/student/dashboard','/instructor/courses/create','/admin/users','/cart']) {
    await page.goto(route)
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible()
  }
})

test('validates registration and shows service setup feedback',async({page})=>{
  await page.goto('/register')
  await page.getByRole('button',{name:'Create account'}).click()
  await expect(page.locator('input[name=full_name]')).toBeFocused()
  await page.getByLabel('Full name').fill('Morgan Lee')
  await page.getByLabel('Email address').fill('morgan@example.test')
  await page.getByLabel('Password',{exact:true}).fill('local-fixture-password')
  await page.getByRole('button',{name:'Create account'}).click()
  await expect(page.getByRole('alert').filter({ hasText: 'once Supabase is configured' })).toBeVisible()
})

test('supports keyboard navigation and fits a small viewport',async({page})=>{
  await page.setViewportSize({width:375,height:812})
  await page.goto('/')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link',{name:'Skip to content'})).toBeFocused()
  const hasOverflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth)
  expect(hasOverflow).toBe(false)
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Explore courses'}).click()
  await expect(page.getByRole('heading',{name:'Course catalogue'})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth)).toBe(false)
})

test('rejects an unsigned Stripe webhook and verifies certificate form handling',async({page,request})=>{
  const webhook=await request.post('/api/webhooks/stripe',{data:{id:'evt_wrong'}})
  expect(webhook.status()).toBe(400)
  await page.goto('/verify')
  await page.getByLabel('Certificate code').fill('invalid-code')
  await page.getByRole('button',{name:'Verify certificate'}).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Enter a valid certificate code' })).toBeVisible()
})
