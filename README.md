# MPD Client for Deno

A TypeScript client for connecting to and controlling
[MPD (Music Player Daemon)](https://www.musicpd.org/) servers, built for Deno.

## Architecture

The library is split into two main classes:

- **MPDConnection** (`mpd-connection.ts`) - Low-level TCP connection manager
  that handles the MPD protocol communication, sending commands, and parsing
  responses
- **MPDClient** (`mpd-client.ts`) - High-level interface with convenient methods
  for common MPD operations (play, pause, status, etc.)

## Features

- Connect to MPD servers via TCP
- Full MPD protocol support (based on
  [MPD Protocol Documentation](https://mpd.readthedocs.io/en/stable/protocol.html))
- Type-safe TypeScript API
- Async/await interface
- Password authentication support
- Convenient helper methods for common operations
- Raw command support for full protocol access
- Separation of concerns between connection management and MPD operations

## Usage

### Basic Example

```typescript
import { MPDClient } from "./mpd-client.ts";
import { MPDConnection } from "./mpd-connection.ts";

// Create a connection
const connection = new MPDConnection({
  host: "localhost",
  port: 6600,
  password: "optional_password",
});

// Create a client with the connection
const client = new MPDClient(connection);

// Connect to the server
await connection.connect();

// Get current status
const status = await client.status();
console.log(status);

// Get current song
const song = await client.currentSong();
console.log(song);

// Playback control
await client.play();
await client.pause();
await client.stop();
await client.next();
await client.previous();
await client.setVolume(75);

// Playlist management
await client.add("music/song.mp3");
await client.clear();

// Browse music directory
const rootContents = await client.listInfo();
console.log(rootContents.directory); // Array of directory names
console.log(rootContents.file); // Array of file names

const albumContents = await client.listInfo("Albums/Rock");
console.log(albumContents);

// Disconnect
await connection.disconnect();
```

### Alternative: Using the Factory Method

For convenience, you can use the static `connect()` method:

```typescript
import { MPDClient } from "./mpd-client.ts";

// Create and connect in one step
const { client, connection } = await MPDClient.connect({
  host: "localhost",
  port: 6600,
  password: "optional_password",
});

// Client is already connected and ready to use
const status = await client.status();

await connection.disconnect();
```

### Running the Example

```bash
deno run --allow-net main.ts
```

## API Reference

### MPDClient

High-level client for MPD operations.

#### Constructor

```typescript
new MPDClient(connection: MPDConnection)
```

**Parameters:**

- `connection` (MPDConnection) - An instance of MPDConnection to use for
  communication

**Static Methods:**

```typescript
MPDClient.connect(config?: MPDConfig): Promise<{ client: MPDClient; connection: MPDConnection }>
```

Creates a connection, connects to the server, and returns both the client and
connection instances ready to use.

**Config options:**

- `host` (string, default: "localhost") - MPD server hostname
- `port` (number, default: 6600) - MPD server port
- `password` (string, optional) - Server password if authentication is required

#### Methods

**Connection Management**

- Connection management is handled through the `MPDConnection` instance
- Call `connection.connect()` to establish connection
- Call `connection.disconnect()` to close connection
- Call `connection.isConnected()` to check connection status

**Playback Control**

- `play(position?: number): Promise<void>` - Start playback (optionally at
  specific position)
- `pause(state?: boolean): Promise<void>` - Toggle or set pause state
- `stop(): Promise<void>` - Stop playback
- `next(): Promise<void>` - Skip to next track
- `previous(): Promise<void>` - Go to previous track
- `setVolume(volume: number): Promise<void>` - Set volume (0-100)

**Playlist Management**

- `add(uri: string): Promise<void>` - Add a song or stream to the playlist
- `clear(): Promise<void>` - Clear the current playlist

**Information**

- `status(): Promise<Record<string, string | string[]>>` - Get current player
  status
- `currentSong(): Promise<Record<string, string | string[]>>` - Get current song
  information
- `listInfo(uri?: string): Promise<Record<string, string | string[]>>` - List
  directories and files in the music directory

---

### MPDConnection

Low-level connection manager for the MPD protocol.

#### Constructor

```typescript
new MPDConnection(config?: MPDConnectionConfig)
```

**Config options:**

- `host` (string, default: "localhost") - MPD server hostname
- `port` (number, default: 6600) - MPD server port
- `password` (string, optional) - Server password if authentication is required

#### Methods

**Connection Management**

- `connect(): Promise<void>` - Connect to the MPD server
- `disconnect(): Promise<void>` - Disconnect from the MPD server
- `isConnected(): boolean` - Check if currently connected

**Raw Commands**

- `sendCommand(command: string): Promise<MPDResponse>` - Send a raw MPD command
- `sendCommandList(commands: string[]): Promise<MPDResponse>` - Send multiple
  commands as a batch
- `parseResponse(response: string): Record<string, string | string[]>` - Parse
  MPD response data

### Response Format

```typescript
interface MPDResponse {
  ok: boolean; // true if command succeeded
  data: string; // Response data from server
  error?: string; // Error message if ok is false
}
```

## Advanced Usage

### Using MPDClient (Recommended)

For most use cases, use the high-level `MPDClient`:

**Method 1: Create connection and client separately**

```typescript
import { MPDClient } from "./mpd-client.ts";
import { MPDConnection } from "./mpd-connection.ts";

const connection = new MPDConnection({ host: "localhost", port: 6600 });
const client = new MPDClient(connection);
await connection.connect();

// Use convenient methods
await client.play();
const status = await client.status();
```

**Method 2: Use the factory method**

```typescript
import { MPDClient } from "./mpd-client.ts";

// Creates connection and connects automatically
const { client, connection } = await MPDClient.connect({
  host: "localhost",
  port: 6600,
});

// Use convenient methods
const status = await client.status();
```

### Using MPDConnection Directly

For advanced use cases requiring full protocol access:

```typescript
import { MPDConnection } from "./mpd-connection.ts";

const connection = new MPDConnection({ host: "localhost", port: 6600 });
await connection.connect();

// Send raw commands
const response = await connection.sendCommand("listplaylists");
if (response.ok) {
  const playlists = connection.parseResponse(response.data);
  console.log(playlists);
}
```

### Send Custom Commands

You can send any MPD protocol command via the connection:

```typescript
import { MPDClient } from "./mpd-client.ts";
import { MPDConnection } from "./mpd-connection.ts";

const connection = new MPDConnection({ host: "localhost" });
const client = new MPDClient(connection);
await connection.connect();

// List all playlists
const response = await connection.sendCommand("listplaylists");
if (response.ok) {
  const playlists = connection.parseResponse(response.data);
  console.log(playlists);
}

// Add a song to the queue (or use client.add())
await connection.sendCommand('add "path/to/song.mp3"');

// Search for songs
const searchResponse = await connection.sendCommand('search artist "Beatles"');
const results = connection.parseResponse(searchResponse.data);
```

### Batch Commands

For efficiency, send multiple commands in a single request:

```typescript
import { MPDClient } from "./mpd-client.ts";
import { MPDConnection } from "./mpd-connection.ts";

const connection = new MPDConnection({ host: "localhost" });
const client = new MPDClient(connection);
await connection.connect();

const response = await connection.sendCommandList([
  "clear",
  'add "song1.mp3"',
  'add "song2.mp3"',
  "play",
]);
```

## Requirements

- Deno 1.x or higher
- An MPD server running and accessible

## License

MIT
