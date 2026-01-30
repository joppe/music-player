import { MPDClient } from "./mpd-client.ts";
import { MPDConnection } from "./mpd-connection.ts";

// Example usage of the MPD client
async function main() {
  // Method 1: Create connection and client separately
  const connection = new MPDConnection({
    host: "localhost",
    port: 6600,
    // password: "your_password_if_needed",
  });

  const client = new MPDClient(connection);

  try {
    console.log("Connecting to MPD server...");
    await connection.connect();
    console.log("Connected successfully!");

    // Get current status
    console.log("\n=== Status ===");
    const status = await client.status();
    console.log(status);

    // Get current song
    console.log("\n=== Current Song ===");
    const currentSong = await client.currentSong();
    console.log(currentSong);

    // Example: Send a custom command using the connection
    console.log("\n=== Custom Command (listplaylists) ===");
    const playlistsResponse = await connection.sendCommand("listplaylists");
    if (playlistsResponse.ok) {
      const playlists = connection.parseResponse(playlistsResponse.data);
      console.log(playlists);
    }

    // Example: Play control
    // await client.play();
    // await client.pause();
    // await client.stop();
    // await client.next();
    // await client.previous();
    // await client.setVolume(50);

    // Example: Playlist management
    await client.add("file:///home/joppe/Music/01.mp3");
    await client.clear();

    // Disconnect
    // console.log("\nDisconnecting...");
    // await connection.disconnect();
    // console.log("Disconnected successfully!");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Error:", message);
    await connection.disconnect();
    Deno.exit(1);
  }
}

// Method 2: Use the convenience factory method
async function mainUsingFactory() {
  try {
    // This creates the connection and connects in one step
    const { client, connection } = await MPDClient.connect({
      host: "localhost",
      port: 6600,
      // password: "your_password_if_needed",
    });

    console.log("Connected successfully!");

    // Use the client
    const status = await client.status();
    console.log(status);

    await connection.disconnect();
  } catch (error) {
    console.error("Error:", error);
    Deno.exit(1);
  }
}

// Run the example
if (import.meta.main) {
  // Choose which method to run:
  main();
  // Or use the factory method:
  // mainUsingFactory();
}
