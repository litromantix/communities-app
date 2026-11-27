# Phone notification setup

The code is implemented, but delivery needs the following production setup.
Never paste the server key, VAPID private key, or delivery secret into chat or Git.
Only `NEXT_PUBLIC_VAPID_PUBLIC_KEY` is a public value.

## 1. Apply the database migration

Run `supabase/migrations/0014_web_push.sql` once after `0013_notifications.sql`.
It adds opted-in devices, a private per-device queue, and delivery claim/retry
functions. The notification trigger queues only devices already enrolled when
the notification is created. It does not send old inbox entries to new devices.

## 2. Configure Vercel

`npm run push:setup` generates keys and a random delivery secret into the ignored
`.env.local` file. It keeps existing keys and prints no secret values. This command
has already been run locally for this implementation. Do not rotate the key pair
on each deployment; existing device subscriptions depend on it.

Copy these entries from `.env.local` into Vercel's production environment settings:

- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `PUSH_DELIVERY_SECRET`

Also configure:

- `VAPID_SUBJECT`: `mailto:` followed by your monitored support email, or the
  public HTTPS origin of your app. Do not use localhost.
- `SUPABASE_SERVICE_ROLE_KEY`: your project's server-only service-role/secret key.
  Keep this separate from the public Supabase key. It is never sent to the browser.

Keep `NEXT_PUBLIC_SUPABASE_URL` and the production `NEXT_PUBLIC_SITE_URL` set.
Redeploy after setting these variables, because the public VAPID key is included
at build time. Phone controls stay unavailable until the required server settings
are present. The ordinary inbox keeps working without them.

## 3. Add the immediate-delivery webhook

In Supabase Database Webhooks, create a webhook with:

- Table: `public.push_deliveries`
- Event: **INSERT only** (not UPDATE or DELETE)
- Method: POST
- URL: `https://communities-app-omega.vercel.app/api/push`
- Headers: `Content-Type: application/json` and
  `Authorization: Bearer <the exact PUSH_DELIVERY_SECRET value>`
- Timeout: 10,000 milliseconds if the UI asks.

Use the stable production address, not a protected preview deployment. This
endpoint checks its own secret and intentionally bypasses browser login. A
request without the correct secret returns 401, not a login redirect. It reads
the actual job from the database; webhook-supplied recipients or message text
cannot override the stored job.

## 4. Enable background retries

Enable Supabase Cron and pg_net. In Supabase Vault, add two secrets through the
dashboard: `push_app_origin` containing your production HTTPS origin, and
`push_delivery_secret` containing the same value as `PUSH_DELIVERY_SECRET`.
Then schedule this job once in SQL Editor (values are read from Vault, not embedded):

```sql
select cron.schedule('retry-phone-notifications', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets
            where name = 'push_app_origin' limit 1) || '/api/push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret
        from vault.decrypted_secrets where name = 'push_delivery_secret' limit 1)
    ),
    body := '{"retry":true}'::jsonb,
    timeout_milliseconds := 30000
  );
$$);
```

Do not schedule duplicate jobs. The worker processes at most ten pending jobs
per retry request, five at a time. Failed sends retry with bounded backoff, up to
five attempts. Claims have a 90-second lease, preventing simultaneous duplicate
sends and allowing recovery if a worker stops. An ambiguous network timeout can
cause a retry after a provider accepted the first send; notification tags collapse
the same notification on the device. Delivery is best effort, not guaranteed.
Check Cron/webhook logs and Vercel response codes if a send does not arrive.

## 5. Enable and test a real device

1. Open the production app, sign in, and accept **Update app** if offered.
2. On iPhone/iPad, install to the Home Screen and launch from there first.
3. Open Notifications and tap **Enable phone notifications**, then allow permission.
4. From a different account, publish an announcement or reply to a private note.
5. Close the recipient's app and check that the generic phone alert arrives.
6. Tap it: it should open the protected inbox, requiring login if necessary.
7. Test disabling notifications, signing out, leaving a community, and transferring
   community admin. New pushes must stop when the device or recipient loses access.

No live push messages were sent during automated testing. Test real delivery on
an iPhone and Android after configuration; OS power settings and browser policies
can delay messages. Browser permission alone is not enrollment: the server must
successfully save the subscription. A student can opt out per device while keeping
the in-app inbox. There are no per-community mute settings in this first version.

## Privacy and operation

Subscriptions store endpoint/encryption material and a signed-in Auth session ID.
The server rechecks unread status, source access, current roles/membership, and
the Auth session before sending; already-read or older-than-24-hour jobs are skipped.
Sign-out removes enrollment and revokes the local Auth session. Push previews
contain only a generic prompt to open the inbox, with an opaque notification ID
for deduplication. They contain no community names or private note text. Encryption
and VAPID signing use `web-push`. Expired provider endpoints (404/410) are removed.

Database activity is never blocked by an external push provider. The queue and
webhook run after the notification is recorded; an unsuccessful push does not
remove or mark the inbox notification read. Retry claims and completion functions
are executable only by the server role. Subscription endpoints are limited to
known browser push providers, validated again before any outgoing request.

References: [Supabase webhooks](https://supabase.com/docs/guides/database/webhooks),
[Supabase Cron](https://supabase.com/docs/guides/cron/quickstart),
[Auth sessions](https://supabase.com/docs/guides/auth/sessions), and
[Web Push library](https://github.com/web-push-libs/web-push).
