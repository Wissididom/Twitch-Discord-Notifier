# Twitch-Discord-Notifier

Receives [Twitch EventSub](https://dev.twitch.tv/docs/eventsub/) webhook
notifications and posts them to Discord channels or threads via webhooks.

Supported events:

| Subscription type               | Required scope (granted by a moderator) |
| ------------------------------- | --------------------------------------- |
| `channel.unban_request.create`  | `moderator:read:unban_requests`         |
| `channel.unban_request.resolve` | `moderator:read:unban_requests`         |

## Setup

1. Create an application in the
   [Twitch Developer Console](https://dev.twitch.tv/console) and add
   `<your public URL>/auth-callback` as an OAuth redirect URL.
2. Copy `example.env` to `.env` and fill it in. `EVENTSUB_SECRET` is a random
   string of 10–100 characters that you make up.
3. Copy `example.config.json` to `config.json` and configure which events of
   which channel go to which webhook:

   ```json
   [
     {
       "channel": "123456789",
       "events": [
         {
           "event": "channel.unban_request.create",
           "webhook": "https://discord.com/api/webhooks/…",
           "threadId": null,
           "hideBroadcaster": false
         }
       ]
     }
   ]
   ```

   `channel` is the broadcaster's user ID. An event can be listed several times
   to send it to multiple webhooks. `threadId` posts into a thread (or forum
   post) of the webhook's channel.
4. Start the app (`deno task start` or Docker, see below) and make it reachable
   over HTTPS on port 443, e.g. with a reverse proxy or
   `cloudflared --url http://localhost:1337`.
5. Have the moderator whose permissions should be used open `/auth` once to
   grant the app the required scopes.
6. Create the subscriptions:

   ```sh
   deno task subs create channel.unban_request.create <channel login> --moderator <moderator login>
   deno task subs create channel.unban_request.resolve <channel login> --moderator <moderator login>
   deno task subs list
   deno task subs delete <subscription id>
   ```

## Running

```sh
deno task start   # or `deno task dev` to restart on changes
```

With Docker (expects `.env` and `config.json` next to `docker-compose.yml`):

```sh
docker compose up -d
```

### Environment variables

| Variable                | Description                                                   |
| ----------------------- | ------------------------------------------------------------- |
| `TWITCH_CLIENT_ID`      | Client ID of your Twitch application                          |
| `TWITCH_CLIENT_SECRET`  | Client secret of your Twitch application                      |
| `TWITCH_REDIRECT_URI`   | `<your public URL>/auth-callback`                             |
| `TWITCH_SCOPES`         | Optional, scopes requested by `/auth` (space/comma separated) |
| `EVENTSUB_SECRET`       | Secret used to verify that notifications come from Twitch     |
| `PORT`                  | Port to listen on (default `3000`)                            |
| `CONFIG_PATH`           | Optional, path to the config file (default `config.json`)     |
| `EVENTSUB_CALLBACK_URL` | Public URL of the app, used by `deno task subs create`        |
| `MODERATOR_LOGIN`       | Optional default for `--moderator`                            |

## Development

```sh
deno task check   # format, lint and type check
deno task test
```

To add a new event type, create a handler in `src/handlers/` that turns the
event into a Discord webhook payload and register it in `src/handlers/index.ts`.
`test_commands.txt` has [Twitch CLI](https://dev.twitch.tv/docs/cli/) commands
to send test events.
