# Twitch-Discord-Notifier

Receives [Twitch EventSub](https://dev.twitch.tv/docs/eventsub/) webhook
notifications and posts them to Discord channels or threads via webhooks, or as
a message or announcement into a Twitch chat.

Supported events:

| Subscription type               | Required scope for the subscription            |
| ------------------------------- | ---------------------------------------------- |
| `channel.raid`                  | none                                           |
| `channel.unban_request.create`  | `moderator:read:unban_requests` (by moderator) |
| `channel.unban_request.resolve` | `moderator:read:unban_requests` (by moderator) |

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
   to send it to multiple targets. `threadId` posts into a thread (or forum
   post) of the webhook's channel. See [Targets](#targets) for all options.
4. Start the app (`deno task start` or Docker, see below) and make it reachable
   over HTTPS on port 443, e.g. with a reverse proxy or
   `cloudflared --url http://localhost:1337`.
5. Grant the app the scopes it needs by opening `/auth` (see
   [Authorization](#authorization)).
6. Create the subscriptions:

   ```sh
   deno task subs create channel.unban_request.create <channel login> --moderator <moderator login>
   deno task subs create channel.unban_request.resolve <channel login> --moderator <moderator login>
   deno task subs create channel.raid <channel login> --direction outgoing  # or incoming
   deno task subs list
   deno task subs delete <subscription id>
   ```

## Targets

Every entry in `events` is a target that receives the event.

**Discord webhook** (the default):

| Field             | Description                                             |
| ----------------- | ------------------------------------------------------- |
| `webhook`         | Discord webhook URL                                     |
| `threadId`        | Optional, thread/forum post to post into                |
| `hideBroadcaster` | Optional, leave the configured channel out of the embed |

**Twitch chat** (`"type": "twitch-chat"`), posts into the chat of the configured
channel:

| Field          | Description                                                                 |
| -------------- | --------------------------------------------------------------------------- |
| `senderId`     | User ID of the account that sends the message                               |
| `message`      | Template, `<field>` is replaced by the event's field of the same name       |
| `announcement` | Optional, send as announcement instead of a normal message                  |
| `color`        | Optional announcement color: `blue`, `green`, `orange`, `purple`, `primary` |

The fields available in `message` are those of the event, see the
[EventSub reference](https://dev.twitch.tv/docs/eventsub/reference/), e.g.
`<to_broadcaster_user_name>` or `<viewers>` for `channel.raid`.

**Raids** involve two channels. A raid is sent to the targets of both the
raiding and the raided channel; `"direction": "outgoing"` or `"incoming"` limits
a target to one side. Example: post a link to the raided channel into your own
chat when you raid someone, and log incoming raids to Discord:

```json
{
  "channel": "123456789",
  "events": [
    {
      "event": "channel.raid",
      "direction": "outgoing",
      "type": "twitch-chat",
      "senderId": "987654321",
      "announcement": true,
      "message": "<to_broadcaster_user_name>: https://www.twitch.tv/<to_broadcaster_user_login>"
    },
    {
      "event": "channel.raid",
      "direction": "incoming",
      "webhook": "https://discord.com/api/webhooks/…"
    }
  ]
}
```

Twitch only sends the raids you subscribed to: subscribe with
`--direction outgoing` and/or `--direction incoming` accordingly.

## Authorization

The app only uses an app access token; accounts grant it permissions once by
opening `/auth` and logging in. `/auth` asks for `TWITCH_SCOPES` (default
`moderator:read:unban_requests`); add `?scopes=…` to ask for others. Twitch
always shows the account picker, so you can authorize several accounts one after
another.

| Who                                     | Link                                                                   |
| --------------------------------------- | ---------------------------------------------------------------------- |
| Moderator for unban requests            | `/auth`                                                                |
| Chat sender (messages)                  | `/auth?scopes=user:bot,user:write:chat`                                |
| Chat sender (messages + announcements)  | `/auth?scopes=user:bot,user:write:chat,moderator:manage:announcements` |
| Broadcaster of the channel to post into | `/auth?scopes=channel:bot`                                             |

The broadcaster authorization is not needed for normal messages when the sender
is the broadcaster or a moderator of the channel. Announcements always need it,
and the sender must be the broadcaster or a moderator.

## Running

```sh
deno task start   # or `deno task dev` to restart on changes
```

With Docker (expects `.env` and `config.json` next to `docker-compose.yml`):

```sh
docker compose up -d
```

### Environment variables

| Variable                | Description                                                  |
| ----------------------- | ------------------------------------------------------------ |
| `TWITCH_CLIENT_ID`      | Client ID of your Twitch application                         |
| `TWITCH_CLIENT_SECRET`  | Client secret of your Twitch application                     |
| `TWITCH_REDIRECT_URI`   | `<your public URL>/auth-callback`                            |
| `TWITCH_SCOPES`         | Optional, default scopes for `/auth` (space/comma separated) |
| `EVENTSUB_SECRET`       | Secret used to verify that notifications come from Twitch    |
| `PORT`                  | Port to listen on (default `3000`)                           |
| `CONFIG_PATH`           | Optional, path to the config file (default `config.json`)    |
| `EVENTSUB_CALLBACK_URL` | Public URL of the app, used by `deno task subs create`       |
| `MODERATOR_LOGIN`       | Optional default for `--moderator`                           |

## Development

```sh
deno task check   # format, lint and type check
deno task test
```

To add a new event type, create a handler in `src/handlers/` that turns the
event into a Discord webhook payload and register it in `src/handlers/index.ts`.
Twitch chat targets work for every registered event without extra code.
`test_commands.txt` has [Twitch CLI](https://dev.twitch.tv/docs/cli/) commands
to send test events.
