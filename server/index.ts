import express from "express";
import cors from "cors";
import { createServer } from "http";
import { Server } from "socket.io";

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const rooms = new Map<string, any>();

const wordList = [
  "Apple", "Elephant", "Rocket", "Rainbow",
  "Guitar", "Pencil", "Dolphin", "Castle",
  "Pizza", "Airplane", "Butterfly", "Camera",
  "Sunflower", "Train", "Turtle", "Mountain",
  "Robot", "Ice Cream", "Football", "Umbrella"
];

const getSetting = (
  value: any,
  defaultValue: number,
  min: number,
  max: number
) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return defaultValue;
  return Math.max(min, Math.min(max, Math.floor(number)));
};

const normalizeWord = (word: string) =>
  word.trim().toLowerCase().replace(/\s+/g, " ");

const getRandomWords = (count = 3) => {
  const shuffled = [...wordList].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
};

const getPlayerRoom = (socket: any) =>
  [...socket.rooms].find((id) => id !== socket.id);

// PUBLIC ROOMS
const getPublicRooms = () => {
  return [...rooms.values()]
    .filter((room: any) =>
      !room.settings.isPrivate &&
      room.phase === "lobby" &&
      room.players.length < room.settings.maxPlayers
    )
    .map((room: any) => ({
      roomId: room.roomId,
      hostName:
        room.players.find(
          (p: any) => p.playerId === room.hostId
        )?.playerName || "Host",
      playersCount: room.players.length,
      maxPlayers: room.settings.maxPlayers,
      rounds: room.settings.rounds,
      drawTime: room.settings.drawTime,
      phase: room.phase
    }));
};

const broadcastPublicRooms = () => {
  io.emit("public_rooms_updated", getPublicRooms());
};

// BROADCAST PLAYER AND HOST INFORMATION
const broadcastPlayers = (roomId: string, room: any) => {
  io.to(roomId).emit("players_updated", {
    players: room.players,
    hostId: room.hostId
  });
};

const clearRoundTimers = (room: any) => {
  if (room.timerInterval) {
    clearInterval(room.timerInterval);
    room.timerInterval = null;
  }

  if (room.hintTimeouts) {
    room.hintTimeouts.forEach((timeout: any) =>
      clearTimeout(timeout)
    );
    room.hintTimeouts = [];
  }

  if (room.nextRoundTimeout) {
    clearTimeout(room.nextRoundTimeout);
    room.nextRoundTimeout = null;
  }
};

const finishGame = (roomId: string, room: any) => {
  clearRoundTimers(room);

  room.phase = "game_over";
  room.word = null;
  room.wordOptions = [];

  const leaderboard = [...room.players].sort(
    (a: any, b: any) => b.score - a.score
  );

  io.to(roomId).emit("game_over", {
    winner: leaderboard[0] || null,
    leaderboard
  });

  io.to(roomId).emit("game_state", {
    phase: "game_over",
    round: room.round,
    totalRounds: room.totalRounds,
    drawerId: null,
    wordLength: null
  });

  console.log("Game finished:", roomId);
};

const scheduleNextRound = (roomId: string, room: any) => {
  if (room.nextRoundTimeout) {
    clearTimeout(room.nextRoundTimeout);
  }

  room.nextRoundTimeout = setTimeout(() => {
    if (!rooms.has(roomId) || room.phase !== "round_over") return;

    room.nextRoundTimeout = null;
    room.round += 1;
    startRound(roomId, room);
  }, 3500);
};

const endRound = (
  roomId: string,
  room: any,
  result: {
    winnerName?: string | null;
    timedOut?: boolean;
  } = {}
) => {
  if (!room || room.phase !== "playing") return;

  clearRoundTimers(room);
  room.phase = "round_over";

  io.to(roomId).emit("round_over", {
    word: room.word,
    winnerName: result.winnerName || null,
    players: room.players,
    round: room.round,
    totalRounds: room.totalRounds,
    timedOut: result.timedOut || false
  });

  scheduleNextRound(roomId, room);
};

const getMaskedWord = (room: any) => {
  if (!room.word) return "";

  return room.word
    .split("")
    .map((character: string, index: number) => {
      if (character === " ") return " ";
      return room.hints.includes(index) ? character : "_";
    })
    .join(" ");
};

// TIMER AND HINTS
const startRoundTimer = (roomId: string, room: any) => {
  const drawTime = getSetting(
    room.settings.drawTime,
    60,
    15,
    240
  );

  const hintCount = getSetting(
    room.settings.hints,
    2,
    0,
    5
  );

  room.timeLeft = drawTime;
  room.hints = [];

  const letterPositions = room.word
    .split("")
    .map((character: string, index: number) =>
      character === " " ? -1 : index
    )
    .filter((index: number) => index !== -1);

  room.hintPositions = [...letterPositions].sort(
    () => Math.random() - 0.5
  );

  room.hintTimeouts = [];

  io.to(roomId).emit("word_hint", {
    maskedWord: getMaskedWord(room),
    revealedLetters: 0,
    totalLetters: letterPositions.length
  });

  const actualHintCount = Math.min(
    hintCount,
    letterPositions.length
  );

  const hintInterval =
    (drawTime * 1000) / (actualHintCount + 1);

  for (let i = 0; i < actualHintCount; i++) {
    const timeout = setTimeout(() => {
      if (!rooms.has(roomId) || room.phase !== "playing") return;

      const position = room.hintPositions[i];

      if (position !== undefined) {
        room.hints.push(position);
      }

      io.to(roomId).emit("word_hint", {
        maskedWord: getMaskedWord(room),
        revealedLetters: room.hints.length,
        totalLetters: letterPositions.length
      });
    }, hintInterval * (i + 1));

    room.hintTimeouts.push(timeout);
  }

  io.to(roomId).emit("timer_update", {
    timeLeft: room.timeLeft
  });

  room.timerInterval = setInterval(() => {
    if (room.phase !== "playing") {
      clearRoundTimers(room);
      return;
    }

    room.timeLeft -= 1;

    io.to(roomId).emit("timer_update", {
      timeLeft: room.timeLeft
    });

    if (room.timeLeft <= 0) {
      endRound(roomId, room, { timedOut: true });
    }
  }, 1000);
};

// START ROUND
const startRound = (roomId: string, room: any) => {
  if (room.round > room.totalRounds) {
    finishGame(roomId, room);
    return;
  }

  clearRoundTimers(room);

  let drawerId = null;

  for (let i = 0; i < room.turnOrder.length; i++) {
    const index =
      (room.round - 1 + i) % room.turnOrder.length;

    const candidateId = room.turnOrder[index];

    if (
      room.players.some(
        (p: any) => p.playerId === candidateId
      )
    ) {
      drawerId = candidateId;
      break;
    }
  }

  if (!drawerId) {
    finishGame(roomId, room);
    return;
  }

  room.drawerId = drawerId;
  room.word = null;
  room.wordOptions = [];
  room.guessedPlayers = [];
  room.hints = [];
  room.hintPositions = [];
  room.timeLeft = 0;
  room.phase = "choosing";

  const wordCount = getSetting(
    room.settings.wordCount,
    3,
    1,
    5
  );

  room.wordOptions = getRandomWords(wordCount);

  io.to(roomId).emit("game_state", {
    phase: "choosing",
    round: room.round,
    totalRounds: room.totalRounds,
    drawerId: room.drawerId,
    wordLength: null
  });

  io.to(drawerId).emit("word_options", room.wordOptions);

  console.log("Round:", room.round, "Drawer:", drawerId);
};

app.get("/", (_req, res) => {
  res.send("Skribbl Clone Backend Running");
});

io.on("connection", (socket) => {
  console.log("Player connected:", socket.id);

  // GET PUBLIC ROOMS
  socket.on("get_public_rooms", () => {
    socket.emit("public_rooms_updated", getPublicRooms());
  });

  // CREATE ROOM
  socket.on("create_room", ({ hostName, settings = {} }) => {
    try {
      if (
        typeof hostName !== "string" ||
        !hostName.trim()
      ) {
        socket.emit("error_message", "Please enter your name");
        return;
      }

      let roomId = "";

      do {
        roomId = Math.random().toString(36).substring(2, 8);
      } while (rooms.has(roomId));

      const roomSettings = {
        maxPlayers: getSetting(settings.maxPlayers, 8, 2, 20),
        rounds: getSetting(settings.rounds, 3, 2, 10),
        drawTime: getSetting(settings.drawTime, 60, 15, 240),
        wordCount: getSetting(settings.wordCount, 3, 1, 5),
        hints: getSetting(settings.hints, 2, 0, 5),
        isPrivate: Boolean(settings.isPrivate)
      };

      const room = {
        roomId,
        hostId: socket.id,
        players: [
          {
            playerId: socket.id,
            playerName: hostName.trim(),
            score: 0,
            ready: false
          }
        ],
        settings: roomSettings,
        phase: "lobby",
        round: 0,
        totalRounds: 0,
        turnOrder: [],
        drawerId: null,
        word: null,
        wordOptions: [],
        hints: [],
        hintPositions: [],
        guessedPlayers: [],
        timeLeft: 0,
        timerInterval: null,
        hintTimeouts: [],
        nextRoundTimeout: null
      };

      rooms.set(roomId, room);
      socket.join(roomId);

      socket.emit("room_created", room);

      broadcastPublicRooms();

      console.log("Room created:", roomId);
    } catch (error) {
      console.error("Create room error:", error);
      socket.emit("error_message", "Unable to create room");
    }
  });

  // JOIN ROOM
  socket.on("join_room", ({ roomId, playerName }) => {
    if (
      typeof roomId !== "string" ||
      typeof playerName !== "string" ||
      !playerName.trim()
    ) {
      socket.emit(
        "error_message",
        "Enter a valid room code and player name"
      );
      return;
    }

    const cleanRoomId = roomId.trim().toLowerCase();
    const room = rooms.get(cleanRoomId);

    if (!room) {
      socket.emit(
        "error_message",
        "Room not found. Check the room code."
      );
      return;
    }

    if (
      room.players.some(
        (p: any) => p.playerId === socket.id
      )
    ) {
      socket.emit("room_joined", room);
      return;
    }

    if (room.phase !== "lobby") {
      socket.emit("error_message", "Game has already started");
      return;
    }

    if (
      room.players.some(
        (p: any) =>
          p.playerName.toLowerCase() ===
          playerName.trim().toLowerCase()
      )
    ) {
      socket.emit(
        "error_message",
        "This player name is already taken"
      );
      return;
    }

    if (room.players.length >= room.settings.maxPlayers) {
      socket.emit("error_message", "Room is full");
      return;
    }

    const player = {
      playerId: socket.id,
      playerName: playerName.trim(),
      score: 0,
      ready: false
    };

    room.players.push(player);
    socket.join(cleanRoomId);

    socket.emit("room_joined", room);

    socket.to(cleanRoomId).emit("player_joined", {
      player,
      players: room.players
    });

    broadcastPlayers(cleanRoomId, room);
    broadcastPublicRooms();

    console.log(playerName, "joined:", cleanRoomId);
  });

  // READY / NOT READY
  socket.on("toggle_ready", ({ roomId, ready }) => {
    const cleanRoomId =
      typeof roomId === "string"
        ? roomId.trim().toLowerCase()
        : "";

    const room = rooms.get(cleanRoomId);

    if (!room) {
      socket.emit("error_message", "Room not found");
      return;
    }

    if (room.phase !== "lobby") {
      socket.emit(
        "error_message",
        "Ready status can only change in lobby"
      );
      return;
    }

    const player = room.players.find(
      (p: any) => p.playerId === socket.id
    );

    if (!player) return;

    player.ready = Boolean(ready);

    broadcastPlayers(cleanRoomId, room);
  });

  // KICK PLAYER
  socket.on("kick_player", ({ roomId, targetId }) => {
    const cleanRoomId =
      typeof roomId === "string"
        ? roomId.trim().toLowerCase()
        : "";

    const room = rooms.get(cleanRoomId);

    if (!room) {
      socket.emit("error_message", "Room not found");
      return;
    }

    if (room.hostId !== socket.id) {
      socket.emit(
        "error_message",
        "Only host can remove players"
      );
      return;
    }

    if (room.phase !== "lobby") {
      socket.emit(
        "error_message",
        "Players can only be removed in lobby"
      );
      return;
    }

    if (
      typeof targetId !== "string" ||
      targetId === room.hostId
    ) {
      socket.emit("error_message", "Invalid player selection");
      return;
    }

    const target = room.players.find(
      (p: any) => p.playerId === targetId
    );

    if (!target) {
      socket.emit("error_message", "Player not found");
      return;
    }

    room.players = room.players.filter(
      (p: any) => p.playerId !== targetId
    );

    const targetSocket = io.sockets.sockets.get(targetId);

    if (targetSocket) {
      targetSocket.emit("kicked_from_room");
      targetSocket.leave(cleanRoomId);
    }

    broadcastPlayers(cleanRoomId, room);
    broadcastPublicRooms();

    console.log(
      target.playerName,
      "removed from room:",
      cleanRoomId
    );
  });

  // START GAME
  socket.on("start_game", ({ roomId }) => {
    const cleanRoomId =
      typeof roomId === "string"
        ? roomId.trim().toLowerCase()
        : "";

    const room = rooms.get(cleanRoomId);

    if (!room) {
      socket.emit("error_message", "Room not found");
      return;
    }

    if (room.hostId !== socket.id) {
      socket.emit(
        "error_message",
        "Only the host can start the game"
      );
      return;
    }

    if (room.phase !== "lobby") {
      socket.emit(
        "error_message",
        "Game has already started"
      );
      return;
    }

    if (room.players.length < 2) {
      socket.emit(
        "error_message",
        "At least 2 players are required"
      );
      return;
    }

    const allPlayersReady = room.players.every(
      (p: any) => p.ready === true
    );

    if (!allPlayersReady) {
      socket.emit(
        "error_message",
        "All players including host must be ready before starting."
      );
      return;
    }

    room.turnOrder = room.players.map(
      (p: any) => p.playerId
    );

    room.totalRounds =
      room.players.length *
      getSetting(room.settings.rounds, 3, 2, 10);

    room.players.forEach((p: any) => {
      p.score = 0;
    });

    room.round = 1;

    startRound(cleanRoomId, room);

    broadcastPublicRooms();

    console.log(
      "Game started. Total turns:",
      room.totalRounds
    );
  });

  // SELECT WORD
  socket.on("select_word", ({ roomId, word }) => {
    const cleanRoomId =
      typeof roomId === "string"
        ? roomId.trim().toLowerCase()
        : "";

    const room = rooms.get(cleanRoomId);

    if (!room) {
      socket.emit("error_message", "Room not found");
      return;
    }

    if (
      room.phase !== "choosing" ||
      room.drawerId !== socket.id
    ) {
      socket.emit(
        "error_message",
        "You cannot select a word now"
      );
      return;
    }

    if (
      typeof word !== "string" ||
      !room.wordOptions.includes(word)
    ) {
      socket.emit("error_message", "Invalid word selection");
      return;
    }

    room.word = word;
    room.wordOptions = [];
    room.phase = "playing";
    room.guessedPlayers = [];

    io.to(cleanRoomId).emit("game_state", {
      phase: "playing",
      round: room.round,
      totalRounds: room.totalRounds,
      drawerId: room.drawerId,
      wordLength: word.length
    });

    io.to(socket.id).emit("your_word", word);

    startRoundTimer(cleanRoomId, room);

    console.log("Word selected:", word);
  });

  // DRAWING EVENTS
  socket.on("draw_start", (data) => {
    const roomId = getPlayerRoom(socket);
    const room = roomId ? rooms.get(roomId) : null;

    if (
      !room ||
      room.phase !== "playing" ||
      room.drawerId !== socket.id
    ) return;

    socket.to(roomId).emit("draw_data", data);
  });

  socket.on("draw_move", (data) => {
    const roomId = getPlayerRoom(socket);
    const room = roomId ? rooms.get(roomId) : null;

    if (
      !room ||
      room.phase !== "playing" ||
      room.drawerId !== socket.id
    ) return;

    socket.to(roomId).emit("draw_data", data);
  });

  socket.on("draw_end", () => {
    const roomId = getPlayerRoom(socket);
    const room = roomId ? rooms.get(roomId) : null;

    if (
      !room ||
      room.phase !== "playing" ||
      room.drawerId !== socket.id
    ) return;

    socket.to(roomId).emit("draw_end");
  });

  socket.on("canvas_clear", () => {
    const roomId = getPlayerRoom(socket);
    const room = roomId ? rooms.get(roomId) : null;

    if (
      !room ||
      room.phase !== "playing" ||
      room.drawerId !== socket.id
    ) return;

    socket.to(roomId).emit("canvas_clear");
  });

  socket.on("draw_undo", () => {
    const roomId = getPlayerRoom(socket);
    const room = roomId ? rooms.get(roomId) : null;

    if (
      !room ||
      room.phase !== "playing" ||
      room.drawerId !== socket.id
    ) return;

    socket.to(roomId).emit("draw_undo");
  });

  // CHAT AND SCORING
  socket.on("chat", ({ roomId, text }) => {
    const cleanRoomId =
      typeof roomId === "string"
        ? roomId.trim().toLowerCase()
        : "";

    const room = rooms.get(cleanRoomId);

    const player = room?.players.find(
      (p: any) => p.playerId === socket.id
    );

    if (
      !player ||
      typeof text !== "string" ||
      !text.trim()
    ) return;

    const messageText = text.trim();

    if (
      room.phase === "playing" &&
      room.word &&
      socket.id !== room.drawerId &&
      !room.guessedPlayers.includes(socket.id) &&
      normalizeWord(messageText) === normalizeWord(room.word)
    ) {
      room.guessedPlayers.push(socket.id);

      const drawTime = getSetting(
        room.settings.drawTime,
        60,
        15,
        240
      );

      const speedBonus = Math.round(
        50 * (Math.max(0, room.timeLeft) / drawTime)
      );

      const basePoints = 100;
      const guesserPoints = basePoints + speedBonus;

      player.score += guesserPoints;

      const drawer = room.players.find(
        (p: any) => p.playerId === room.drawerId
      );

      const drawerBasePoints = 50;
      const drawerBonus = Math.floor(speedBonus / 2);
      const drawerPoints = drawerBasePoints + drawerBonus;

      if (drawer) {
        drawer.score += drawerPoints;
      }

      io.to(cleanRoomId).emit("chat_message", {
        playerId: socket.id,
        playerName: player.playerName,
        text: `${player.playerName} guessed the word correctly!`,
        isCorrect: true
      });

      io.to(cleanRoomId).emit("score_update", {
        players: room.players,
        guessedPlayerId: socket.id,
        drawerId: room.drawerId,
        word: room.word,
        winnerName: player.playerName,
        scoring: {
          basePoints,
          speedBonus,
          guesserPoints,
          drawerBasePoints,
          drawerBonus,
          drawerPoints
        }
      });

      endRound(cleanRoomId, room, {
        winnerName: player.playerName
      });

      return;
    }

    if (
      room.phase === "playing" ||
      room.phase === "round_over"
    ) {
      io.to(cleanRoomId).emit("chat_message", {
        playerId: socket.id,
        playerName: player.playerName,
        text: messageText,
        isCorrect: false
      });
    }
  });

  // DISCONNECT AND HOST TRANSFER
  socket.on("disconnect", () => {
    console.log("Player disconnected:", socket.id);

    for (const [roomId, room] of rooms) {
      const player = room.players.find(
        (p: any) => p.playerId === socket.id
      );

      if (!player) continue;

      room.players = room.players.filter(
        (p: any) => p.playerId !== socket.id
      );

      if (
        room.hostId === socket.id &&
        room.players.length > 0
      ) {
        room.hostId = room.players[0].playerId;

        io.to(roomId).emit("host_changed", {
          hostId: room.hostId
        });
      }

      io.to(roomId).emit("player_left", {
        playerId: socket.id,
        players: room.players,
        hostId: room.hostId
      });

      broadcastPlayers(roomId, room);

      if (room.players.length === 0) {
        clearRoundTimers(room);
        rooms.delete(roomId);
      } else if (
        room.drawerId === socket.id &&
        room.phase === "playing"
      ) {
        endRound(roomId, room, { timedOut: true });
      }

      broadcastPublicRooms();
    }
  });
});

const PORT = 5000;

httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});