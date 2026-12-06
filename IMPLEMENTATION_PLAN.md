# Implementation plan and status

1. **Foundation.** Set up the Next.js App Router, reusable controls, local fonts, and responsive public and workspace layouts.
2. **Database.** Add normalized tables, access policies, storage buckets, database types, and optional development seed. Centralize atomic mutations in PostgreSQL functions.
3. **Accounts and catalogue.** Use Supabase Auth with session refresh and profile management. Read the public catalogue and course details from the published version.
4. **Instructor and administration.** Add course editing and ordering, direct media uploads, quiz authoring, course approvals, user and category management, sales reporting, and moderation.
5. **Learning.** Pin each enrollment to its purchased course version. Track video and lesson progress. Grade assessments and issue verifiable, printable certificates.
6. **Commerce.** Create orders from server-side prices. Verify Stripe webhooks, apply fulfillment and refunds atomically, and enforce order ownership.
7. **Quality and deployment.** Check the app, migrations, and packaged files. Document local and hosted setup and list provider-connected checks in TASKS.md.
