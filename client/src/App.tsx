import { useEffect, useState } from "react";
import { io } from "socket.io-client";

import {
  Palette,
  Users,
  Trophy,
  MessageCircle,
  LogOut,
  Play,
  Send,
  Copy,
  Sparkles,
  Crown,
  Settings2,
  Gamepad2,
  CheckCircle2,
  Clock,
  Lightbulb,
  Zap,
  Star,
  Lock,
  Globe
} from "lucide-react";

import DrawingCanvas from "./DrawingCanvas";
import "./App.css";

const socket = io("https://skribbl-clone-backend-h9rf.onrender.com", {
  autoConnect: true,
  reconnection: true
});

interface Player {
  playerId: string;
  playerName: string;
  score: number;
  ready: boolean;
}

interface PublicRoom {
  roomId: string;
  hostName: string;
  playersCount: number;
  maxPlayers: number;
  rounds: number;
  drawTime: number;
  phase: string;
}

interface ScoringDetails {
  guessedPlayerId: string;
  drawerId: string;
  winnerName: string;
  scoring: {
    basePoints: number;
    speedBonus: number;
    guesserPoints: number;
    drawerBasePoints: number;
    drawerBonus: number;
    drawerPoints: number;
  };
}

function App() {
  const [playerName, setPlayerName] = useState("");
  const [roomId, setRoomId] = useState("");
  const [currentRoom, setCurrentRoom] = useState("");

  const [players, setPlayers] = useState<Player[]>([]);
  const [isHost, setIsHost] = useState(false);
  const [hostId, setHostId] = useState<string | null>(null);

  const [mySocketId, setMySocketId] = useState<string | null>(
    socket.id || null
  );

  const [message, setMessage] = useState("");
  const [chat, setChat] = useState<any[]>([]);
  const [phase, setPhase] = useState("lobby");
  const [isJoining, setIsJoining] = useState(false);

  const [publicRooms, setPublicRooms] = useState<PublicRoom[]>([]);
  const [roomSearch, setRoomSearch] = useState("");

  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [wordOptions, setWordOptions] = useState<string[]>([]);
  const [selectedWord, setSelectedWord] = useState("");
  const [wordLength, setWordLength] = useState<number | null>(null);

  const [round, setRound] = useState(0);
  const [totalRounds, setTotalRounds] = useState(0);

  const [roundWinner, setRoundWinner] = useState("");
  const [roundAnswer, setRoundAnswer] = useState("");
  const [gameWinner, setGameWinner] = useState("");

  const [timeLeft, setTimeLeft] = useState(0);
  const [maskedWord, setMaskedWord] = useState("");
  const [revealedLetters, setRevealedLetters] = useState(0);
  const [totalLetters, setTotalLetters] = useState(0);

  const [roundScoring, setRoundScoring] =
    useState<ScoringDetails | null>(null);

  const [connectionStatus, setConnectionStatus] = useState(
    socket.connected ? "Connected" : "Connecting..."
  );

  const [settings, setSettings] = useState({
    maxPlayers: 8,
    rounds: 3,
    drawTime: 60,
    wordCount: 3,
    hints: 2,
    isPrivate: false
  });

  const isDrawer = Boolean(
    mySocketId && drawerId === mySocketId
  );

  const myPlayer = players.find(
    (player) => player.playerId === mySocketId
  );

  const isReady = Boolean(myPlayer?.ready);

  const readyCount = players.filter(
    (player) => player.ready
  ).length;

  const allPlayersReady =
    players.length >= 2 &&
    players.every((player) => player.ready);

  // SOCKET LISTENERS
  useEffect(() => {
    const handleConnect = () => {
      setMySocketId(socket.id || null);
      setConnectionStatus("Connected");
      socket.emit("get_public_rooms");
    };

    const handleDisconnect = () => {
      setMySocketId(null);
      setConnectionStatus("Disconnected");
    };

    const handleConnectError = (error: Error) => {
      console.error("CONNECTION ERROR:", error.message);
      setConnectionStatus("Connection error");
    };

    const handlePublicRooms = (rooms: PublicRoom[]) => {
      setPublicRooms(Array.isArray(rooms) ? rooms : []);
    };

    const handleRoomCreated = (room: any) => {
      setMySocketId(socket.id || null);
      setCurrentRoom(room.roomId);
      setRoomId(room.roomId);
      setPlayers(room.players || []);
      setHostId(room.hostId);
      setIsHost(true);
      setPhase(room.phase || "lobby");
      setIsJoining(false);
      setChat([]);
      setDrawerId(null);
      setRound(0);
      setTotalRounds(0);
      setGameWinner("");
      setTimeLeft(0);
      setMaskedWord("");
      setRoundScoring(null);
    };

    const handleRoomJoined = (room: any) => {
      setMySocketId(socket.id || null);
      setCurrentRoom(room.roomId);
      setRoomId(room.roomId);
      setPlayers(room.players || []);
      setHostId(room.hostId);
      setIsHost(room.hostId === socket.id);
      setPhase(room.phase || "lobby");
      setChat([]);
      setDrawerId(null);
      setRound(0);
      setTotalRounds(0);
      setGameWinner("");
      setTimeLeft(0);
      setMaskedWord("");
      setRoundScoring(null);
      setIsJoining(false);
    };

    const handlePlayerJoined = (data: any) => {
      setPlayers(data.players || []);
    };

    const handlePlayersUpdated = (data: any) => {
      setPlayers(data.players || []);

      const updatedHostId = data.hostId || null;

      setHostId(updatedHostId);
      setIsHost(updatedHostId === socket.id);
    };

    const handlePlayerLeft = (data: any) => {
      const updatedPlayers = data.players || [];

      setPlayers(updatedPlayers);

      const updatedHostId = data.hostId || null;

      setHostId(updatedHostId);
      setIsHost(updatedHostId === socket.id);
    };

    const handleHostChanged = (data: any) => {
      const updatedHostId = data.hostId || null;

      setHostId(updatedHostId);
      setIsHost(updatedHostId === socket.id);
    };

    const handleKicked = () => {
      alert("You have been removed from this room by the host.");

      setCurrentRoom("");
      setRoomId("");
      setPlayers([]);
      setHostId(null);
      setIsHost(false);
      setPhase("lobby");
      setChat([]);
      setDrawerId(null);
      setWordOptions([]);
      setSelectedWord("");
      setRound(0);
      setTotalRounds(0);
      setGameWinner("");
      setTimeLeft(0);
      setMaskedWord("");
      setRoundScoring(null);
    };

    const handleGameState = (state: any) => {
      setMySocketId(socket.id || null);
      setPhase(state.phase);
      setDrawerId(state.drawerId ?? null);
      setWordLength(state.wordLength ?? null);

      if (state.round !== undefined) {
        setRound(state.round);
      }

      if (state.totalRounds !== undefined) {
        setTotalRounds(state.totalRounds);
      }

      setSelectedWord("");
      setWordOptions([]);
      setRoundWinner("");
      setRoundAnswer("");
      setMaskedWord("");
      setRevealedLetters(0);
      setTotalLetters(0);
      setRoundScoring(null);

      if (state.phase === "choosing") {
        setTimeLeft(0);
      }
    };

    const handleWordOptions = (words: string[]) => {
      if (Array.isArray(words)) {
        setWordOptions(words);
      }
    };

    const handleYourWord = (word: string) => {
      setSelectedWord(word);
    };

    const handleTimerUpdate = (data: any) => {
      setTimeLeft(Math.max(0, Number(data.timeLeft) || 0));
    };

    const handleWordHint = (data: any) => {
      setMaskedWord(data.maskedWord || "");
      setRevealedLetters(data.revealedLetters || 0);
      setTotalLetters(data.totalLetters || 0);
    };

    const handleChatMessage = (data: any) => {
      setChat((previous) => [...previous, data]);
    };

    const handleScoreUpdate = (data: any) => {
      if (data.players) {
        setPlayers(data.players);
      }

      if (data.scoring) {
        setRoundScoring({
          guessedPlayerId: data.guessedPlayerId,
          drawerId: data.drawerId,
          winnerName: data.winnerName,
          scoring: data.scoring
        });
      }
    };

    const handleRoundOver = (data: any) => {
      setPhase("round_over");
      setRoundWinner(data.winnerName || "");
      setRoundAnswer(data.word || "");
      setTimeLeft(0);

      if (data.players) {
        setPlayers(data.players);
      }
    };

    const handleGameOver = (data: any) => {
      setPhase("game_over");

      const winner = data?.winner;

      const winnerName =
        typeof winner === "string"
          ? winner
          : winner?.playerName || winner?.name || "";

      setGameWinner(winnerName || "No winner");

      if (Array.isArray(data?.leaderboard)) {
        setPlayers(data.leaderboard);
      }

      setWordOptions([]);
      setSelectedWord("");
      setRoundWinner("");
      setRoundAnswer("");
      setDrawerId(null);
      setTimeLeft(0);
      setMaskedWord("");
    };

    const handleError = (error: any) => {
      console.error("SERVER ERROR:", error);
      setIsJoining(false);

      const errorText =
        typeof error === "string"
          ? error
          : error?.message || "Something went wrong.";

      alert(errorText);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);

    socket.on("public_rooms_updated", handlePublicRooms);

    socket.on("room_created", handleRoomCreated);
    socket.on("room_joined", handleRoomJoined);
    socket.on("player_joined", handlePlayerJoined);
    socket.on("players_updated", handlePlayersUpdated);
    socket.on("player_left", handlePlayerLeft);
    socket.on("host_changed", handleHostChanged);
    socket.on("kicked_from_room", handleKicked);

    socket.on("game_state", handleGameState);
    socket.on("word_options", handleWordOptions);
    socket.on("your_word", handleYourWord);

    socket.on("timer_update", handleTimerUpdate);
    socket.on("word_hint", handleWordHint);

    socket.on("chat_message", handleChatMessage);
    socket.on("score_update", handleScoreUpdate);
    socket.on("round_over", handleRoundOver);
    socket.on("game_over", handleGameOver);

    socket.on("error_message", handleError);

    if (socket.connected) {
      setMySocketId(socket.id || null);
      setConnectionStatus("Connected");
      socket.emit("get_public_rooms");
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);

      socket.off("public_rooms_updated", handlePublicRooms);

      socket.off("room_created", handleRoomCreated);
      socket.off("room_joined", handleRoomJoined);
      socket.off("player_joined", handlePlayerJoined);
      socket.off("players_updated", handlePlayersUpdated);
      socket.off("player_left", handlePlayerLeft);
      socket.off("host_changed", handleHostChanged);
      socket.off("kicked_from_room", handleKicked);

      socket.off("game_state", handleGameState);
      socket.off("word_options", handleWordOptions);
      socket.off("your_word", handleYourWord);

      socket.off("timer_update", handleTimerUpdate);
      socket.off("word_hint", handleWordHint);

      socket.off("chat_message", handleChatMessage);
      socket.off("score_update", handleScoreUpdate);
      socket.off("round_over", handleRoundOver);
      socket.off("game_over", handleGameOver);

      socket.off("error_message", handleError);
    };
  }, []);

  // CREATE ROOM
  const createRoom = () => {
    if (!playerName.trim()) {
      alert("Please enter your name");
      return;
    }

    if (!socket.connected) {
      alert("Server connection nahi hai. Please check server.");
      socket.connect();
      return;
    }

    socket.emit("create_room", {
      hostName: playerName.trim(),
      settings
    });
  };

  // JOIN ROOM
  const joinRoom = () => {
    if (!playerName.trim() || !roomId.trim()) {
      alert("Enter your name and room code");
      return;
    }

    if (isJoining) return;

    if (!socket.connected) {
      alert("Server connection nahi hai. Please wait.");
      socket.connect();
      return;
    }

    setIsJoining(true);

    socket.emit("join_room", {
      roomId: roomId.trim(),
      playerName: playerName.trim()
    });
  };

  // JOIN PUBLIC ROOM
  const joinListedRoom = (selectedRoomId: string) => {
    if (!playerName.trim()) {
      alert("Please enter your player name first.");
      return;
    }

    if (isJoining) return;

    if (!socket.connected) {
      alert("Server connection nahi hai. Please wait.");
      socket.connect();
      return;
    }

    setRoomId(selectedRoomId);
    setIsJoining(true);

    socket.emit("join_room", {
      roomId: selectedRoomId,
      playerName: playerName.trim()
    });
  };

  // READY / NOT READY
  const toggleReady = () => {
    if (!socket.connected || !currentRoom) return;

    socket.emit("toggle_ready", {
      roomId: currentRoom,
      ready: !isReady
    });
  };

  // KICK PLAYER
  const kickPlayer = (
    targetId: string,
    targetName: string
  ) => {
    if (!isHost || phase !== "lobby") return;

    const confirmed = window.confirm(
      `Are you sure you want to remove ${targetName}?`
    );

    if (!confirmed) return;

    socket.emit("kick_player", {
      roomId: currentRoom,
      targetId
    });
  };

  // START GAME
  const startGame = () => {
    if (!socket.connected || !currentRoom) {
      alert("Server disconnected. Please refresh.");
      return;
    }

    if (players.length < 2) {
      alert("At least 2 players are required.");
      return;
    }

    if (!isHost) {
      alert("Only the host can start the game.");
      return;
    }

    if (!allPlayersReady) {
      alert("All players including host must be ready.");
      return;
    }

    setGameWinner("");
    setRoundScoring(null);

    socket.emit("start_game", {
      roomId: currentRoom
    });
  };

  // SELECT WORD
  const selectWord = (word: string) => {
    if (!socket.connected || !currentRoom || !isDrawer) return;

    socket.emit("select_word", {
      roomId: currentRoom,
      word
    });

    setWordOptions([]);
  };

  // CHAT AND GUESSING
  const sendChat = () => {
    const typedMessage = message.trim();

    if (!typedMessage || !socket.connected || !currentRoom) return;

    if (phase === "round_over" || phase === "game_over") return;

    socket.emit("chat", {
      roomId: currentRoom,
      text: typedMessage
    });

    setMessage("");
  };

  // LEAVE ROOM
  const leaveRoom = () => {
    window.location.reload();
  };

  // COPY ROOM CODE
  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(currentRoom);
      alert("Room code copied!");
    } catch {
      alert("Please copy room code: " + currentRoom);
    }
  };

  const sortedPlayers = [...players].sort(
    (a, b) => b.score - a.score
  );

  const filteredPublicRooms = publicRooms.filter((room) => {
    const search = roomSearch.trim().toLowerCase();

    return (
      room.roomId.toLowerCase().includes(search) ||
      room.hostName.toLowerCase().includes(search)
    );
  });

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  };

  // MY ROUND POINTS
  const myRoundPoints = (() => {
    if (!roundScoring || !mySocketId) return null;

    if (mySocketId === roundScoring.guessedPlayerId) {
      return {
        role: "Guesser",
        base: roundScoring.scoring.basePoints,
        bonus: roundScoring.scoring.speedBonus,
        total: roundScoring.scoring.guesserPoints
      };
    }

    if (mySocketId === roundScoring.drawerId) {
      return {
        role: "Drawer",
        base: roundScoring.scoring.drawerBasePoints,
        bonus: roundScoring.scoring.drawerBonus,
        total: roundScoring.scoring.drawerPoints
      };
    }

    return null;
  })();

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <div className="brand-icon">
            <Palette size={25} />
          </div>

          <div>
            <h1>Skribbl.io</h1>
            <p>Draw • Guess • Create • Connect</p>
          </div>
        </div>

        <div className="header-tag">
          <Sparkles size={15} />
          Creative Game Zone
        </div>
      </header>

      {!currentRoom ? (
        <main className="home">
          <div className="welcome-card">
            <div className="welcome-icon">
              <Gamepad2 size={34} />
            </div>

            <div className="welcome-heading">
              <span className="eyebrow">WELCOME TO THE FUN</span>
              <h2>Let's Play Together!</h2>
              <p>
                Create a room, invite your friends and show
                your creativity through drawing.
              </p>
            </div>

            <label>YOUR PLAYER NAME</label>

            <input
              type="text"
              placeholder="Enter your name..."
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              maxLength={20}
            />

            <div className="settings-heading">
              <Settings2 size={19} />
              <h3>Room Settings</h3>
            </div>

            <div className="settings-grid">
              <div>
                <label>Maximum Players</label>
                <select
                  value={settings.maxPlayers}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      maxPlayers: Number(e.target.value)
                    })
                  }
                >
                  {[2, 4, 6, 8, 10, 15, 20].map((n) => (
                    <option key={n} value={n}>
                      {n} Players
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Rounds</label>
                <select
                  value={settings.rounds}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      rounds: Number(e.target.value)
                    })
                  }
                >
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} Rounds
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Draw Time</label>
                <select
                  value={settings.drawTime}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      drawTime: Number(e.target.value)
                    })
                  }
                >
                  {[15, 30, 60, 90, 120, 180, 240].map((n) => (
                    <option key={n} value={n}>
                      {n} Seconds
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Words per Round</label>
                <select
                  value={settings.wordCount}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      wordCount: Number(e.target.value)
                    })
                  }
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} Words
                    </option>
                  ))}
                </select>
              </div>

              <div className="full-width">
                <label>Hints</label>
                <select
                  value={settings.hints}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      hints: Number(e.target.value)
                    })
                  }
                >
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} Hints
                    </option>
                  ))}
                </select>
              </div>

              <div className="full-width room-visibility-setting">
                <label>Room Visibility</label>

                <div className="visibility-options">
                  <button
                    type="button"
                    className={`visibility-option ${
                      !settings.isPrivate ? "active" : ""
                    }`}
                    onClick={() =>
                      setSettings({
                        ...settings,
                        isPrivate: false
                      })
                    }
                  >
                    <Globe size={19} />

                    <span>
                      <strong>Public Room</strong>
                      <small>Open room</small>
                    </span>

                    {!settings.isPrivate && (
                      <CheckCircle2 size={18} />
                    )}
                  </button>

                  <button
                    type="button"
                    className={`visibility-option ${
                      settings.isPrivate ? "active" : ""
                    }`}
                    onClick={() =>
                      setSettings({
                        ...settings,
                        isPrivate: true
                      })
                    }
                  >
                    <Lock size={19} />

                    <span>
                      <strong>Private Room</strong>
                      <small>Share room code with friends</small>
                    </span>

                    {settings.isPrivate && (
                      <CheckCircle2 size={18} />
                    )}
                  </button>
                </div>

                <small className="scoring-note">
                  Private rooms are hidden from public search.
                  Public rooms appear in the room listing.
                </small>
              </div>
            </div>

            <button
              type="button"
              className="primary-btn"
              onClick={createRoom}
            >
              <Play size={18} />
              Create New Room
            </button>

            <div className="separator">
              <span>OR JOIN YOUR FRIENDS</span>
            </div>

            <label>ROOM CODE</label>

            <input
              placeholder="Enter room code..."
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
            />

            <button
              type="button"
              className="secondary-btn"
              onClick={joinRoom}
              disabled={isJoining}
            >
              <Users size={18} />
              {isJoining ? "Joining Room..." : "Join Existing Room"}
            </button>

            <section className="public-rooms-section">
              <div className="public-rooms-heading">
                <div>
                  <h3>
                    <Globe size={20} />
                    Public Rooms
                  </h3>
                  <p>Find a room and play with other people.</p>
                </div>

                <span className="count-pill">
                  {publicRooms.length} Available
                </span>
              </div>

              <input
                type="text"
                className="public-room-search"
                placeholder="Search by room code or host name..."
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
              />

              <div className="public-rooms-list">
                {filteredPublicRooms.map((room) => (
                  <div
                    className="public-room-card"
                    key={room.roomId}
                  >
                    <div className="public-room-info">
                      <strong>
                        {room.roomId.toUpperCase()}
                      </strong>

                      <small>Host: {room.hostName}</small>

                      <div className="public-room-meta">
                        <span>
                          <Users size={14} />
                          {room.playersCount}/{room.maxPlayers}
                        </span>

                        <span>
                          <Clock size={14} />
                          {room.drawTime}s
                        </span>

                        <span>{room.rounds} rounds</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="public-room-join"
                      disabled={isJoining}
                      onClick={() =>
                        joinListedRoom(room.roomId)
                      }
                    >
                      {isJoining ? "Joining..." : "Join"}
                    </button>
                  </div>
                ))}

                {filteredPublicRooms.length === 0 && (
                  <div className="public-rooms-empty">
                    <Users size={28} />

                    <strong>
                      {roomSearch
                        ? "No matching public rooms"
                        : "No public rooms available"}
                    </strong>

                    <small>
                      Create a public room or try another search.
                    </small>
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>
      ) : (
        <main className="dashboard">
          <div className="dashboard-top">
            <div>
              <span className="eyebrow">YOUR GAME SPACE</span>
              <h2>Game Dashboard</h2>
              <p>Get ready to draw and have fun!</p>
            </div>

            <button className="leave-btn" onClick={leaveRoom}>
              <LogOut size={17} />
              Leave
            </button>
          </div>

          <div className="dashboard-grid">
            <section className="game-panel">
              <div className="room-header">
                <div>
                  <span className="small-label">
                    CURRENT ROOM
                  </span>
                  <h2>{currentRoom}</h2>
                </div>

                <button
                  className="copy-btn"
                  onClick={copyRoomCode}
                >
                  <Copy size={16} />
                  Copy Code
                </button>
              </div>

              <div className="game-status">
                <div className="status-item">
                  <span className="status-icon purple">
                    <Sparkles size={18} />
                  </span>

                  <div>
                    <small>Game Status</small>
                    <strong>{phase.replace("_", " ")}</strong>
                  </div>
                </div>

                <div className="status-item">
                  <span className="status-icon mint">
                    <Users size={18} />
                  </span>

                  <div>
                    <small>Players</small>
                    <strong>{players.length} Joined</strong>
                  </div>
                </div>
              </div>

              {round > 0 && (
                <div className="connection-info">
                  <small>
                    Round: {round} / {totalRounds || "—"}
                  </small>
                </div>
              )}

              <div className="connection-info">
                <small>
                  Server: {connectionStatus} | Your ID:{" "}
                  {mySocketId || "Connecting..."}
                </small>
              </div>

              {/* WORD SELECTION */}
              {phase === "choosing" && (
                <div className="word-selection-panel">
                  <h3>✨ Choose a Word</h3>

                  {isDrawer ? (
                    <>
                      <p>
                        You are the drawer. Select one word:
                      </p>

                      <div className="word-options">
                        {wordOptions.map((word) => (
                          <button
                            key={word}
                            className="word-option-btn"
                            onClick={() => selectWord(word)}
                          >
                            {word}
                          </button>
                        ))}
                      </div>

                      {wordOptions.length === 0 && (
                        <p>Loading word options...</p>
                      )}
                    </>
                  ) : (
                    <p>
                      🎨{" "}
                      {players.find(
                        (p) => p.playerId === drawerId
                      )?.playerName || "The drawer"}{" "}
                      is choosing a word. Get ready!
                    </p>
                  )}
                </div>
              )}

              {/* TIMER AND HINTS */}
              {phase === "playing" && (
                <div className="word-selection-panel timer-hint-panel">
                  <div className="timer-display">
                    <div>
                      <Clock size={20} />
                      <span>Time Remaining</span>
                    </div>

                    <strong
                      className={
                        timeLeft <= 10 ? "timer-warning" : ""
                      }
                    >
                      {formatTime(timeLeft)}
                    </strong>
                  </div>

                  {isDrawer ? (
                    <h3>
                      <CheckCircle2 size={19} />
                      You are drawing! Your word:{" "}
                      {selectedWord || "Loading..."}
                    </h3>
                  ) : (
                    <>
                      <h3>
                        🎯{" "}
                        {players.find(
                          (p) => p.playerId === drawerId
                        )?.playerName || "Player"}{" "}
                        is drawing.
                      </h3>

                      <div className="masked-word">
                        {maskedWord || "_ ".repeat(wordLength || 0)}
                      </div>

                      <div className="hint-progress">
                        <Lightbulb size={16} />
                        Hints revealed: {revealedLetters} /{" "}
                        {totalLetters}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* ROUND OVER */}
              {phase === "round_over" && (
                <div className="word-selection-panel">
                  <h3>
                    <CheckCircle2 size={20} />
                    Round Completed!
                  </h3>

                  <p>
                    {roundWinner
                      ? `${roundWinner} guessed correctly!`
                      : "Time is up! The round has ended."}
                  </p>

                  <p>
                    Correct word: <strong>{roundAnswer}</strong>
                  </p>

                  {roundScoring && (
                    <div className="scoring-result">
                      <h3>
                        <Star size={19} />
                        Points Breakdown
                      </h3>

                      <p>
                        <strong>{roundScoring.winnerName}</strong>{" "}
                        earned{" "}
                        <strong>
                          {roundScoring.scoring.guesserPoints} points
                        </strong>.
                      </p>

                      <p>
                        Drawer earned{" "}
                        <strong>
                          {roundScoring.scoring.drawerPoints} points
                        </strong>.
                      </p>

                      {myRoundPoints && (
                        <div className="my-points-card">
                          <span>
                            <Trophy size={18} />
                            Your Round Points ({myRoundPoints.role})
                          </span>

                          <div className="points-breakdown">
                            <div>
                              <small>Base Points</small>
                              <strong>+{myRoundPoints.base}</strong>
                            </div>

                            <div>
                              <small>Speed Bonus</small>
                              <strong>+{myRoundPoints.bonus}</strong>
                            </div>

                            <div className="total-points">
                              <small>Total Earned</small>
                              <strong>+{myRoundPoints.total}</strong>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {!roundScoring && (
                    <p>No guessing points were awarded this round.</p>
                  )}

                  <p>Next round starting soon...</p>
                </div>
              )}

              {/* GAME OVER */}
              {phase === "game_over" && (
                <div className="word-selection-panel">
                  <h3>
                    <Trophy size={22} />
                    Game Over!
                  </h3>

                  <p>
                    <Crown size={18} /> Winner:{" "}
                    <strong>{gameWinner || "Calculating..."}</strong>
                  </p>

                  <p>All rounds have been completed.</p>
                  <p>Final scores are shown in the leaderboard.</p>
                </div>
              )}

              {/* PLAYERS AND LOBBY */}
              <div className="players-section">
                <div className="section-heading">
                  <div>
                    <Users size={19} />
                    <h3>Players in Room</h3>
                  </div>

                  <span className="count-pill">
                    {players.length}
                  </span>
                </div>

                {phase === "lobby" && (
                  <div className="lobby-panel">
                    <div className="lobby-heading">
                      <div>
                        <h3>Room Lobby</h3>
                        <p>
                          Get everyone ready before starting.
                        </p>
                      </div>

                      <span className="ready-count">
                        {readyCount}/{players.length} Ready
                      </span>
                    </div>

                    <div className="ready-progress">
                      <div
                        className="ready-progress-fill"
                        style={{
                          width: `${
                            players.length > 0
                              ? (readyCount / players.length) * 100
                              : 0
                          }%`
                        }}
                      />
                    </div>

                    <button
                      type="button"
                      className={`ready-btn ${
                        isReady ? "is-ready" : ""
                      }`}
                      onClick={toggleReady}
                    >
                      <CheckCircle2 size={18} />
                      {isReady
                        ? "You are Ready — Click to Cancel"
                        : "I'm Ready"}
                    </button>

                    <p className="lobby-help">
                      {players.length < 2
                        ? "Waiting for at least 2 players..."
                        : allPlayersReady
                          ? "Everyone is ready! Host can start the game."
                          : "Waiting for all players to become ready."}
                    </p>
                  </div>
                )}

                <div className="players-list">
                  {players.map((player, index) => (
                    <div className="player" key={player.playerId}>
                      <div className="player-info">
                        <div
                          className={`player-avatar avatar-${index % 5}`}
                        >
                          {player.playerName
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div className="player-name">
                          <strong>{player.playerName}</strong>

                          <small>
                            {player.playerId === drawerId
                              ? "🎨 Drawing"
                              : player.playerId === hostId
                                ? "👑 Host"
                                : "Player"}
                          </small>
                        </div>
                      </div>

                      <div className="player-actions">
                        {phase === "lobby" && (
                          <span
                            className={`player-ready ${
                              player.ready ? "ready" : ""
                            }`}
                          >
                            {player.ready
                              ? "✓ Ready"
                              : "Not Ready"}
                          </span>
                        )}

                        <div className="player-score">
                          <Trophy size={15} />
                          {player.score} pts
                        </div>

                        {isHost &&
                          phase === "lobby" &&
                          player.playerId !== mySocketId && (
                            <button
                              type="button"
                              className="kick-btn"
                              onClick={() =>
                                kickPlayer(
                                  player.playerId,
                                  player.playerName
                                )
                              }
                            >
                              Remove
                            </button>
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* DRAWING ARENA */}
              <div className="drawing-section">
                <div className="drawing-heading">
                  <div>
                    <h2>🎨 Drawing Arena</h2>
                    <p>
                      {isDrawer
                        ? "Your turn to draw!"
                        : "Watch the drawing and guess!"}
                    </p>
                  </div>

                  <span className="live-badge">
                    LIVE CANVAS
                  </span>
                </div>

                <DrawingCanvas
                  socket={socket}
                  roomId={currentRoom}
                />
              </div>

              {/* HOST START BUTTON */}
              {isHost && phase === "lobby" && (
                <button
                  className="primary-btn start-btn"
                  onClick={startGame}
                  disabled={!allPlayersReady}
                >
                  <Play size={18} />

                  {!allPlayersReady
                    ? `Waiting for Ready Players (${readyCount}/${players.length})`
                    : "Start Game"}
                </button>
              )}
            </section>

            {/* RIGHT SIDEBAR */}
            <aside className="right-sidebar">
              <section className="leaderboard-card">
                <div className="section-heading">
                  <div>
                    <Trophy size={19} />

                    <h3>
                      {phase === "game_over"
                        ? "Final Leaderboard"
                        : "Live Leaderboard"}
                    </h3>
                  </div>
                </div>

                {sortedPlayers.length === 0 ? (
                  <p className="empty-message">No scores yet.</p>
                ) : (
                  sortedPlayers.map((player, index) => (
                    <div
                      className="leaderboard-player"
                      key={player.playerId}
                    >
                      <span className={`rank rank-${index + 1}`}>
                        {index === 0 ? (
                          <Crown size={16} />
                        ) : (
                          index + 1
                        )}
                      </span>

                      <strong>{player.playerName}</strong>

                      <span>{player.score} pts</span>
                    </div>
                  ))
                )}
              </section>

              <section className="leaderboard-card scoring-rules-card">
                <div className="section-heading">
                  <div>
                    <Zap size={19} />
                    <h3>Scoring Rules</h3>
                  </div>
                </div>

                <div className="scoring-rule">
                  <span>Correct Guess</span>
                  <strong>+100 pts</strong>
                </div>

                <div className="scoring-rule">
                  <span>Maximum Speed Bonus</span>
                  <strong>+50 pts</strong>
                </div>

                <div className="scoring-rule">
                  <span>Drawer Base Points</span>
                  <strong>+50 pts</strong>
                </div>

                <p className="scoring-note">
                  Faster correct guesses earn a higher speed bonus.
                </p>
              </section>

              {/* LIVE CHAT */}
              <section className="chat-panel">
                <div className="chat-title">
                  <div>
                    <MessageCircle size={20} />
                    <h3>Live Chat</h3>
                  </div>

                  <span className="online-dot">Online</span>
                </div>

                <div className="chat-messages">
                  {chat.length === 0 && (
                    <div className="chat-empty">
                      <MessageCircle size={30} />
                      <p>No messages yet.</p>
                      <small>Say hello to your friends!</small>
                    </div>
                  )}

                  {chat.map((item, index) => (
                    <div
                      key={index}
                      className={`chat-message ${
                        item.isCorrect ? "correct-message" : ""
                      }`}
                    >
                      <strong>{item.playerName}:</strong>
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>

                <div className="chat-input">
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={
                      phase === "round_over" ||
                      phase === "game_over"
                        ? "Game is not accepting messages"
                        : "Write a message or guess..."
                    }
                    disabled={
                      phase === "round_over" ||
                      phase === "game_over"
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        sendChat();
                      }
                    }}
                  />

                  <button
                    type="button"
                    onClick={sendChat}
                    aria-label="Send message"
                    disabled={
                      phase === "round_over" ||
                      phase === "game_over"
                    }
                  >
                    <Send size={18} />
                  </button>
                </div>
              </section>
            </aside>
          </div>
        </main>
      )}
    </div>
  );
}

export default App;