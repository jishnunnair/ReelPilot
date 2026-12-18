# Connect your accounts and verify a scheduled upload

Keep the local server running. Open [Accounts](http://127.0.0.1:4317/#accounts) in a normal browser on the same computer. You can connect either platform first. Each person running the app uses their own credentials. Never send tokens, client files or login codes in chat or put them in GitHub.

## YouTube

### Create a Google project

Sign in to [Google Cloud](https://console.cloud.google.com/projectcreate) with the account you want to manage the project. Enter a project name, choose the appropriate organization if asked, then click **Create**. Use the project selector at the top to select that same project for every step.

### Enable both YouTube APIs

Open [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) and click **Enable**. This handles uploads, channel details and comments.

Open [YouTube Analytics API](https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com) and click **Enable**. This handles reporting. If the button says **Manage**, that API is already enabled.

### Set up the consent screen

Go to [Google Auth Platform → Branding](https://console.cloud.google.com/auth/branding). If **Get started** appears, enter an app name you recognize and your support email. Choose **External** for a personal Gmail account, add a contact email and finish the setup. Read and accept Google’s requirements only if you agree.

Open [Audience](https://console.cloud.google.com/auth/audience). While the app is in Testing, find **Test users → Add users**, enter the Google email that owns your YouTube channel, then save. For a Brand Account, use your sign-in email here. Choose the channel during authorization.

### Add the three permissions

Open [Data Access](https://console.cloud.google.com/auth/scopes) and choose **Add or remove scopes**. Select these scopes by their exact URLs. If needed, use the manual entry box. Choose **Update** and **Save**.

- `https://www.googleapis.com/auth/youtube.upload`
- `https://www.googleapis.com/auth/youtube.readonly`
- `https://www.googleapis.com/auth/yt-analytics.readonly`

### Download the Desktop client

Go to [Clients](https://console.cloud.google.com/auth/clients) and choose **Create client → Desktop app**. Give it a name and click **Create**. Download the JSON immediately and save it outside the repository. An API key, web client or service account will not work. Desktop clients use a local callback automatically.

### Sign in and check the channel

In **Accounts → YouTube**, choose the downloaded JSON and click **Sign in with Google**. Confirm you recognize the project, choose the right channel and grant all three permissions. Return to Accounts and check the channel name. If it is wrong, disconnect before scheduling.

If access is denied, check the project and test-user email. For a rejected embedded browser, open [the local app](http://127.0.0.1:4317/#accounts) in Chrome or Edge. An external project in Testing normally needs a fresh sign-in after seven days. See [Google’s consent guide](https://developers.google.com/workspace/guides/configure-oauth-consent) and [token expiration rules](https://developers.google.com/identity/protocols/oauth2#expiration).

## Instagram without a Page

### Check for Unified Login

You need a professional Creator or Business account and a Meta app owned by a **business portfolio**. A portfolio is different from a Facebook Page. Check [Meta Business Suite](https://business.facebook.com/) for your portfolio and administrator access. If needed, use the portfolio selector to create one and follow Meta’s verification prompts.

Open [Meta for Developers](https://developers.facebook.com/apps/), register as a developer if prompted and choose **Create app**. Select **Manage messaging & content on Instagram**, associate the app with your business portfolio and finish creating the app. You need an admin role and Facebook Login for Business.

### Find the correct setup tab

In your app dashboard open **Use cases → Manage messaging & content on Instagram → Customize → API setup with Unified login**. The regular Instagram Login tab issues a different kind of token.

If Unified login is missing, check portfolio ownership, your app role and the login product. Follow [Meta’s Unified Login guide](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started). If this route is unavailable, use the linked Page guide below.

### Choose permissions

Under **Configure your app**, create or select a compatible configuration. Check that it includes the following permissions in addition to any Meta requires. Use **Edit permissions** to add insights if missing. Select only the assets you intend to share.

- `instagram_basic`
- `instagram_content_publish`
- `instagram_manage_insights`
- `instagram_manage_comments`

For your own account, look for the development token section in the next step. Full client onboarding can require an HTTPS redirect and webhook endpoint. This local project does not host those endpoints. If Meta requires them before generating a token, use the Page route or an existing compatible system-user token. Never use a stranger’s URL.

### Invite your Instagram profile

In **Generate access tokens**, click **Add account** and invite your professional profile. On [Instagram web](https://www.instagram.com/), open **Settings → Website permissions → Apps and websites → Tester Invites**. Accept your own app’s invitation. Return to the Meta dashboard and refresh.

### Connect with the token

Choose **Generate token** under Unified login. Sign in to the intended account and copy the token when shown. In **Accounts → Instagram → Without a Page**, paste it into **Access token**. Leave Instagram ID blank for a single account. Click **Connect Instagram** and verify the displayed username.

The app needs a Business Integration System User token that can list assigned Instagram accounts. If Meta issues a different test token, the connection may fail. Check the token type, configuration and asset assignment. If several profiles appear in the error, enter the numeric ID shown beside your username. Check the configuration for expiry and reconnect when required.

## Instagram with a Page

### Link your professional account

Use a Facebook Page you manage or [create a Page](https://www.facebook.com/pages/create/). On Instagram, go to your professional profile and choose **Edit profile → Page** under the business information section. Choose the Page and follow the prompts. Alternatively, switch into the Page on Facebook and look under **Settings → Linked accounts → Instagram**.

You need permission to manage the Page. Check that the linked username is correct. Adding a personal Facebook profile to Accounts Center alone does not connect a Page.

### Set up the Meta app

Open [Meta for Developers](https://developers.facebook.com/apps/) and create a business app. If shown, choose **Other → Business**, then add Instagram. On dashboards organized by use case, choose the Instagram content use case. Open **API setup with Facebook login** and configure Facebook Login for Business. Use your own account with an app role for development.

See [Meta’s app setup](https://developers.facebook.com/documentation/instagram-platform/create-an-instagram-app) and [Page discovery guide](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/get-started). Access levels depend on the app and managed assets.

### Generate a Facebook user token

In [Graph API Explorer](https://developers.facebook.com/tools/explorer/), select your app and choose **Get User Access Token**. Add the following permissions. Generate a token, sign in and grant access to the linked Page and Instagram account.

- `pages_show_list`
- `pages_read_engagement`
- `instagram_basic`
- `instagram_content_publish`
- `instagram_manage_insights`
- `instagram_manage_comments`

### Connect the linked profile

In **Accounts → Instagram → With a Page**, paste the Facebook user token. Leave Instagram ID blank unless you manage several profiles. Click **Connect Instagram** and confirm the username. The local server requests the matching Page access token for publishing.

If the Page is missing, check the selected Page, role, app permissions and linked Instagram account. If several appear, enter the numeric Instagram ID shown beside the correct username. Some business-managed Pages require extra access. See [Meta’s publishing requirements](https://developers.facebook.com/documentation/instagram-platform/content-publishing).

For longer use, review [Meta’s token guidance](https://developers.facebook.com/documentation/facebook-login/guides/access-tokens/get-long-lived/) and reconnect with a longer-lived user token. Reconnect if access is revoked or expires.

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

Only use content you intend to share. Open **Create**, choose a video and title, then turn off every destination except the one you want to test. Use **Set time** for a few minutes ahead. Check the selected account, date, local time and audience settings. **Schedule post** requests real publication.

Try a regular Reel first. A Trial Reel can reach real non-followers and requires a separate eligible account feature. Check its trial label in Instagram before scheduling regular and trial copies together. Visit **Analytics → Refresh → Insights** after publication. Metrics may be delayed, and a new post may have no comments yet.
