# Connect your accounts and verify a scheduled upload

Open [Accounts](http://127.0.0.1:4317/#accounts) on your PC. Either account works alone. Never share tokens, files, codes or login links. ReelPilot never needs your password.

**Posting once?** [YouTube Studio](https://studio.youtube.com/) → Create → Upload videos or [Instagram](https://www.instagram.com/) → Create lets you post directly. ReelPilot stays disconnected.

## Start here for the public v1.2.0 download

Choose **Accounts → Connect** for the platform you want. If you see **Setup required**, select **Start guided setup**. You can connect either platform on its own.

| What you want to connect | Where to start |
| --- | --- |
| YouTube channel | [Set up Google and download your desktop client file](#youtube) |
| Instagram Creator or Business account without a Facebook Page | [Set up Instagram through Meta](#instagram-without-a-page) |

The public installer and portable ZIP require your own developer setup. Each person authorizes their own account. Downloading ReelPilot gives you no access to anyone else's channel. To try the interface first, save a local draft.

## Quick sign-in on a publisher-configured build

1. Open **Accounts → Connect YouTube** or **Connect Instagram**.
2. Sign in on Google or Meta and select your own channel or professional Instagram profile. Share only the profile you want. Meta may ask you to select a business portfolio.
3. Review the permissions and approve if you recognize the app. For Instagram the publisher service shown in ReelPilot handles the sign-in token. Use it only if you trust its operator.
4. Check the name in ReelPilot. If you shared several profiles, choose one. Select **Test upload** for a sample or **Choose a video** for your own post.

**Setup required** means that the distributor has not enabled sign-in for that platform. Ask for a configured release or use **Start guided setup** to set up your own app below. Advanced options are under **Accounts → Help and settings**.

## YouTube

### Create your project

Open [Google Cloud](https://console.cloud.google.com/projectcreate). Sign in, name the project **ReelPilot Personal** and click **Create**. Select it at the top of the console. Keep that project selected throughout.

### Enable uploads

Open [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) and click **Enable**. If you see **Manage**, it’s ready. This covers uploads, views, likes and comments.

For optional watch reports, also enable [YouTube Analytics API](https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com).

### Allow your Google account

Go to [Branding](https://console.cloud.google.com/auth/branding) → **Get started**. Enter the app name and support email. Choose **External** for personal Gmail, enter a contact email and finish the prompts.

Open [Audience](https://console.cloud.google.com/auth/audience) → **Test users → Add users**. Save the email you use to sign in to your channel.

### Choose permissions

In [Data Access](https://console.cloud.google.com/auth/scopes) choose **Add or remove scopes**. Add these and click **Update → Save**.

- `https://www.googleapis.com/auth/youtube.upload`
- `https://www.googleapis.com/auth/youtube.readonly`

Only for optional watch reports, also add `https://www.googleapis.com/auth/yt-analytics.readonly`.

### Download your setup file

Open [Clients](https://console.cloud.google.com/auth/clients) → **Create client → Desktop app**. Name it ReelPilot and click **Create**. Download the JSON immediately. Keep it outside the project folder. Desktop apps handle the local callback automatically.

### Choose the file and sign in

Choose the downloaded JSON in ReelPilot. Client details are saved encrypted on this PC. Click **Sign in with Google** and choose your channel. Only approve an app and access you recognize.

**Google shows 403 and says only approved testers can sign in.** Open [Audience](https://console.cloud.google.com/auth/audience) in the project that issued your setup file. Under **Test users**, add the exact Google email you chose, save and start sign-in again from ReelPilot. If the project belongs to someone else, only its administrator can add testers. You can use your own desktop client instead.

[Testing access usually expires after seven days](https://developers.google.com/identity/protocols/oauth2#expiration). Use **Accounts → Manage** to sign in again. Use **Test upload** for a private video. Regular uploads request public visibility even in testing.

## Instagram without a Page

### Check your professional account

Use an Instagram **Creator** or **Business** account. Check [Meta Business Suite](https://business.facebook.com/) for a business portfolio you administer. A portfolio can own an app without a Facebook Page.

### Create your Meta app

Open [Meta for Developers](https://developers.facebook.com/apps/) and register if needed. Choose **Create app → Manage messaging & content on Instagram**. Connect your business portfolio and finish setup.

Open **Use cases → Manage messaging & content on Instagram → Customize → API setup with Unified login**. If missing, check portfolio ownership, your admin role and Facebook Login for Business in [Meta’s guide](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started).

### Choose the access you need

Under **Configure your app**, create or select an Instagram Login Compatible configuration. Include Meta’s required permissions and these for uploads.

- `instagram_basic`
- `instagram_content_publish`

For reach or comment text, respectively, add `instagram_manage_insights` or `instagram_manage_comments` if available. Share only your intended profile.

If Meta requires an HTTPS callback before testing, use a service you control as described in RELEASING.md. Never enter a stranger’s URL. You can still post manually.

### Generate your development token

In **Generate access tokens → Add account**, invite your professional account as an Instagram Tester. On [Instagram](https://www.instagram.com/) open **Settings → Website permissions → Apps and websites → Tester Invites** and accept your own invitation.

Return to Meta, refresh and choose **Generate token**. Sign in and copy the token privately. Use the **Unified login** tab. Standard Instagram Login tokens cannot upload local files through this method.

### Confirm your username

Paste the Unified Login token into ReelPilot. Choose **Find my profile**, then confirm the correct **@username** within two minutes. Clear the token from your clipboard.

If no profile appears, check the business integration system-user token, configuration and assigned Instagram account. Reconnect when access expires.

## Instagram with a Page

### Check the linked account

On your Instagram professional profile open **Edit profile → Page**. Link a Facebook Page you manage or [create a Page](https://www.facebook.com/pages/create/). Check the linked username in Facebook under **Settings → Linked accounts → Instagram**.

### Set up the Meta app

Open [Meta for Developers](https://developers.facebook.com/apps/) and create a business app. Select the Instagram content use case, then **API setup with Facebook login**. Configure Facebook Login for Business. Use your own account with an app role for development. See [Meta’s setup](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/get-started).

### Generate a Facebook user token

In [Graph API Explorer](https://developers.facebook.com/tools/explorer/) select your app and choose **Get User Access Token**. Add these permissions. Generate a token, sign in and grant access to the intended Page and profile.

- `pages_show_list`
- `pages_read_engagement`
- `instagram_basic`
- `instagram_content_publish`

For optional reach and comment text, respectively, add `instagram_manage_insights` and `instagram_manage_comments`.

### Confirm your username

Paste the Facebook user token in ReelPilot and click **Find my profile**. Confirm the correct **@username** within two minutes. ReelPilot keeps the matching Page token locally. Clear your clipboard.

If the Page is missing, check your role, shared assets and [publishing requirements](https://developers.facebook.com/documentation/instagram-platform/content-publishing). Reconnect when access expires. See [Meta’s token guidance](https://developers.facebook.com/documentation/facebook-login/guides/access-tokens/get-long-lived/).

## Test the scheduler

### Schedule one sample

Check the connected account name. Under **Accounts**, select **Test upload** on one account. Review what will be sent and click **Schedule test**. A six-second color-bar video is queued for two minutes later. No personal video is used. Keep the server running and your computer awake and online.

### Check the result

Open **Queue**. You should see **Scheduled**, then **Uploading**, then **Test passed**. Open **Manage** for details. The scheduler checks every ten seconds and processing can take longer. Pause or remove the test before it starts to cancel it.

On YouTube, verify **ReelPilot upload test** in [YouTube Studio → Content](https://studio.youtube.com/). Confirm visibility is **Private** and processing completes. The private video stays on YouTube until you delete it there.

On Instagram, the app uploads to a temporary media container and waits for processing. It stops before publication. The container expires without a visible post. This checks file transfer and processing. It cannot confirm live publishing, Trial Reel eligibility, reach or comments.

### Resolve errors

If a test fails, open **Queue → Manage** and read the message. Check the connection, enabled APIs, permission grants, token expiry and internet connection. If you see **Check upload**, verify the native platform before retrying. Never share unredacted credentials or callback URLs.

### Verify a real post when ready

Only use content you intend to share. Open **Create**, choose a video and title, then turn off every destination except the one you want. Use **Set time** for a few minutes ahead, or **Now** for the next queue check. Verify the account, local time and audience. Confirming **Schedule post** or **Publish now** requests real publication.

Try a regular Reel first. A Trial Reel can reach real non-followers and requires a separate eligible account feature. Check its trial label in Instagram before scheduling regular and trial copies together. Visit **Analytics → Refresh → Insights** after publication. Metrics may be delayed, and a new post may have no comments yet.
