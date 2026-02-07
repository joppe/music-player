/**
 * MPD (Music Player Daemon) Client for Deno
 *
 * High-level interface for interacting with MPD
 * Based on the MPD protocol specification:
 * https://mpd.readthedocs.io/en/stable/protocol.html
 */

import { MPDConnection, type MPDConnectionConfig } from "./mpd-connection.ts";

export interface MPDConfig extends MPDConnectionConfig {}

export class MPDClient {
  private connection: MPDConnection;

  /**
   * Create a new MPD client with an existing connection
   * @param connection - MPDConnection instance to use
   */
  constructor(connection: MPDConnection) {
    this.connection = connection;
  }

  /**
   * Static factory method to create and connect a client
   * @param config - Connection configuration
   * @returns Object with connected client and connection instances
   */
  static async connect(
    config: MPDConfig = {},
  ): Promise<{ client: MPDClient; connection: MPDConnection }> {
    const connection = new MPDConnection(config);
    await connection.connect();
    const client = new MPDClient(connection);
    return { client, connection };
  }

  /**
   * Get current status
   */
  async status(): Promise<Record<string, string | string[]>> {
    const response = await this.connection.sendCommand("status");
    if (!response.ok) {
      throw new Error(`Status command failed: ${response.error}`);
    }
    return this.connection.parseResponse(response.data);
  }

  /**
   * Get current song info
   */
  async currentSong(): Promise<Record<string, string | string[]>> {
    const response = await this.connection.sendCommand("currentsong");
    if (!response.ok) {
      throw new Error(`Current song command failed: ${response.error}`);
    }
    return this.connection.parseResponse(response.data);
  }

  /**
   * Play
   */
  async play(position?: number): Promise<void> {
    const command = position !== undefined ? `play ${position}` : "play";
    const response = await this.connection.sendCommand(command);
    if (!response.ok) {
      throw new Error(`Play command failed: ${response.error}`);
    }
  }

  /**
   * Pause
   */
  async pause(state?: boolean): Promise<void> {
    const command = state !== undefined ? `pause ${state ? 1 : 0}` : "pause";
    const response = await this.connection.sendCommand(command);
    if (!response.ok) {
      throw new Error(`Pause command failed: ${response.error}`);
    }
  }

  /**
   * Stop
   */
  async stop(): Promise<void> {
    const response = await this.connection.sendCommand("stop");
    if (!response.ok) {
      throw new Error(`Stop command failed: ${response.error}`);
    }
  }

  /**
   * Next track
   */
  async next(): Promise<void> {
    const response = await this.connection.sendCommand("next");
    if (!response.ok) {
      throw new Error(`Next command failed: ${response.error}`);
    }
  }

  /**
   * Previous track
   */
  async previous(): Promise<void> {
    const response = await this.connection.sendCommand("previous");
    if (!response.ok) {
      throw new Error(`Previous command failed: ${response.error}`);
    }
  }

  /**
   * Set volume (0-100)
   */
  async setVolume(volume: number): Promise<void> {
    if (volume < 0 || volume > 100) {
      throw new Error("Volume must be between 0 and 100");
    }
    const response = await this.connection.sendCommand(`setvol ${volume}`);
    if (!response.ok) {
      throw new Error(`Set volume command failed: ${response.error}`);
    }
  }

  /**
   * Add a song to the playlist
   * @param uri - URI of the song to add (path relative to music directory or full URI)
   */
  async add(uri: string): Promise<void> {
    const response = await this.connection.sendCommand(`add "${uri}"`);
    if (!response.ok) {
      throw new Error(`Add command failed: ${response.error}`);
    }
  }

  /**
   * Clear the current playlist
   */
  async clear(): Promise<void> {
    const response = await this.connection.sendCommand("clear");
    if (!response.ok) {
      throw new Error(`Clear command failed: ${response.error}`);
    }
  }

  /**
   * List directories and files in the music directory
   * @param uri - Directory path relative to music directory (optional, defaults to root)
   * @returns Parsed response with directory and file information
   */
  async listInfo(uri?: string): Promise<Record<string, string | string[]>> {
    const command = uri ? `lsinfo "${uri}"` : "lsinfo";
    const response = await this.connection.sendCommand(command);
    if (!response.ok) {
      throw new Error(`List info command failed: ${response.error}`);
    }
    return this.connection.parseResponse(response.data);
  }
}
