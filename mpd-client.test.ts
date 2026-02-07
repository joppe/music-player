/**
 * Unit tests for MPDClient class
 */

import { assertEquals, assertRejects } from "@std/assert";
import { MPDClient } from "./mpd-client.ts";
import { MPDConnection } from "./mpd-connection.ts";
import { createMockConnectionFactory, MockConn } from "./test-utils.ts";

// Helper function to create a test client with mock connection
function createTestClient(
  mockConn: MockConn,
): { client: MPDClient; mockConn: MockConn; connection: MPDConnection } {
  const connection = new MPDConnection({
    connectionFactory: createMockConnectionFactory(mockConn),
  });
  const client = new MPDClient(connection);
  return { client, mockConn, connection };
}

Deno.test("MPDClient - constructor creates instance with connection", () => {
  const mockConn = new MockConn();
  const connection = new MPDConnection({
    connectionFactory: createMockConnectionFactory(mockConn),
  });
  const client = new MPDClient(connection);
  assertEquals(connection.isConnected(), false);
});

Deno.test("MPDClient - static connect() creates and connects client", async () => {
  const mockConn = new MockConn();
  const { client, connection } = await MPDClient.connect({
    connectionFactory: createMockConnectionFactory(mockConn),
  });
  assertEquals(connection.isConnected(), true);
  assertEquals(client instanceof MPDClient, true);
});

Deno.test("MPDClient - connect establishes connection", async () => {
  const mockConn = new MockConn();
  const { connection } = createTestClient(mockConn);

  await connection.connect();
  assertEquals(connection.isConnected(), true);
});

Deno.test("MPDClient - disconnect closes connection", async () => {
  const mockConn = new MockConn();
  const { connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.queueRead("OK\n");
  await connection.disconnect();

  assertEquals(connection.isConnected(), false);
});

Deno.test("MPDClient - status returns parsed status", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.queueRead("volume: 50\nrepeat: 1\nrandom: 0\nstate: play\nOK\n");

  const status = await client.status();

  assertEquals(status.volume, "50");
  assertEquals(status.repeat, "1");
  assertEquals(status.random, "0");
  assertEquals(status.state, "play");
});

Deno.test("MPDClient - status throws on error", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.queueRead("ACK [5@0] {status} unknown error\n");

  await assertRejects(
    () => client.status(),
    Error,
    "Status command failed",
  );
});

Deno.test("MPDClient - currentSong returns song info", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.queueRead(
    "file: music/song.mp3\nArtist: Test Artist\nTitle: Test Song\nOK\n",
  );

  const song = await client.currentSong();

  assertEquals(song.file, "music/song.mp3");
  assertEquals(song.Artist, "Test Artist");
  assertEquals(song.Title, "Test Song");
});

Deno.test("MPDClient - play sends play command", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.play();

  assertEquals(mockConn.getLastCommand(), "play");
});

Deno.test("MPDClient - play with position sends play command with position", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.play(5);

  assertEquals(mockConn.getLastCommand(), "play 5");
});

Deno.test("MPDClient - pause sends pause command", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.pause();

  assertEquals(mockConn.getLastCommand(), "pause");
});

Deno.test("MPDClient - pause with state true sends pause 1", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.pause(true);

  assertEquals(mockConn.getLastCommand(), "pause 1");
});

Deno.test("MPDClient - pause with state false sends pause 0", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.pause(false);

  assertEquals(mockConn.getLastCommand(), "pause 0");
});

Deno.test("MPDClient - stop sends stop command", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.stop();

  assertEquals(mockConn.getLastCommand(), "stop");
});

Deno.test("MPDClient - next sends next command", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.next();

  assertEquals(mockConn.getLastCommand(), "next");
});

Deno.test("MPDClient - previous sends previous command", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.previous();

  assertEquals(mockConn.getLastCommand(), "previous");
});

Deno.test("MPDClient - setVolume sends setvol command", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.setVolume(75);

  assertEquals(mockConn.getLastCommand(), "setvol 75");
});

Deno.test("MPDClient - setVolume validates volume range (too low)", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  await assertRejects(
    () => client.setVolume(-1),
    Error,
    "Volume must be between 0 and 100",
  );
});

Deno.test("MPDClient - setVolume validates volume range (too high)", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  await assertRejects(
    () => client.setVolume(101),
    Error,
    "Volume must be between 0 and 100",
  );
});

Deno.test("MPDClient - setVolume allows volume 0", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.setVolume(0);

  assertEquals(mockConn.getLastCommand(), "setvol 0");
});

Deno.test("MPDClient - setVolume allows volume 100", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.setVolume(100);

  assertEquals(mockConn.getLastCommand(), "setvol 100");
});

Deno.test("MPDClient - add sends add command with URI", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.add("music/song.mp3");

  assertEquals(mockConn.getLastCommand(), 'add "music/song.mp3"');
});

Deno.test("MPDClient - add handles URI with spaces", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.add("music/my song.mp3");

  assertEquals(mockConn.getLastCommand(), 'add "music/my song.mp3"');
});

Deno.test("MPDClient - add handles URL", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.add("http://example.com/stream.mp3");

  assertEquals(
    mockConn.getLastCommand(),
    'add "http://example.com/stream.mp3"',
  );
});

Deno.test("MPDClient - add throws on error", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.queueRead("ACK [50@0] {add} file not found\n");

  await assertRejects(
    () => client.add("nonexistent.mp3"),
    Error,
    "Add command failed",
  );
});

Deno.test("MPDClient - clear sends clear command", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("OK\n");

  await client.clear();

  assertEquals(mockConn.getLastCommand(), "clear");
});

Deno.test("MPDClient - clear throws on error", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.queueRead("ACK [5@0] {clear} unknown error\n");

  await assertRejects(
    () => client.clear(),
    Error,
    "Clear command failed",
  );
});

Deno.test("MPDClient - listInfo lists root directory", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.queueRead(
    "directory: Albums\ndirectory: Artists\nfile: song.mp3\nOK\n",
  );

  const result = await client.listInfo();

  assertEquals(result.directory, ["Albums", "Artists"]);
  assertEquals(result.file, "song.mp3");
  assertEquals(mockConn.getLastCommand(), "lsinfo");
});

Deno.test("MPDClient - listInfo lists specific directory", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead(
    "directory: Rock\ndirectory: Jazz\nfile: album1.mp3\nfile: album2.mp3\nOK\n",
  );

  const result = await client.listInfo("Albums");

  assertEquals(result.directory, ["Rock", "Jazz"]);
  assertEquals(result.file, ["album1.mp3", "album2.mp3"]);
  assertEquals(mockConn.getLastCommand(), 'lsinfo "Albums"');
});

Deno.test("MPDClient - listInfo handles paths with spaces", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.clearWriteBuffer();
  mockConn.queueRead("file: track.mp3\nOK\n");

  await client.listInfo("My Music/Rock");

  assertEquals(mockConn.getLastCommand(), 'lsinfo "My Music/Rock"');
});

Deno.test("MPDClient - listInfo throws on error", async () => {
  const mockConn = new MockConn();
  const { client, connection } = createTestClient(mockConn);

  await connection.connect();

  mockConn.queueRead("ACK [50@0] {lsinfo} directory not found\n");

  await assertRejects(
    () => client.listInfo("nonexistent"),
    Error,
    "List info command failed",
  );
});
