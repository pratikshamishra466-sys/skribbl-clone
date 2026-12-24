
import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  Pencil,
  Eraser,
  Undo2,
  Trash2,
  Palette
} from "lucide-react";

interface Props {
  socket: Socket;
  roomId: string;
}

interface Stroke {
  color: string;
  size: number;
  points: { x: number; y: number }[];
}

const COLORS = [
  "#39364f",
  "#ef6b73",
  "#f5a65b",
  "#f2cf5b",
  "#65b98b",
  "#55a9d6",
  "#8271cb",
  "#d879b2"
];

const WIDTH = 900;
const HEIGHT = 520;

function DrawingCanvas({ socket, roomId }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const drawingRef = useRef(false);

  const [color, setColor] = useState("#39364f");
  const [size, setSize] = useState(5);
  const [tool, setTool] = useState<"brush" | "eraser">("brush");

  const drawStroke = (stroke: Stroke) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (!ctx || stroke.points.length === 0) return;

    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const points = stroke.points;

    if (points.length === 1) {
      ctx.beginPath();
      ctx.arc(points[0].x, points[0].y, stroke.size / 2, 0, Math.PI * 2);
      ctx.fillStyle = stroke.color;
      ctx.fill();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);

    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }

    ctx.stroke();
  };

  const redraw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (!ctx) return;

    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    strokesRef.current.forEach(drawStroke);
  };

  const getPoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();

    return {
      x: (event.clientX - rect.left) * (WIDTH / rect.width),
      y: (event.clientY - rect.top) * (HEIGHT / rect.height)
    };
  };

  const startDrawing = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();

    drawingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);

    const point = getPoint(event);
    const selectedColor = tool === "eraser" ? "#fffdfb" : color;

    const stroke: Stroke = {
      color: selectedColor,
      size: tool === "eraser" ? size * 4 : size,
      points: [point]
    };

    strokesRef.current.push(stroke);
    drawStroke(stroke);

    socket.emit("draw_start", {
      roomId,
      type: "start",
      ...stroke,
      point
    });
  };

  const moveDrawing = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;

    const point = getPoint(event);
    const strokes = strokesRef.current;
    const currentStroke = strokes[strokes.length - 1];

    if (!currentStroke) return;

    currentStroke.points.push(point);
    drawStroke(currentStroke);

    socket.emit("draw_move", {
      roomId,
      type: "move",
      point
    });
  };

  const stopDrawing = () => {
    if (!drawingRef.current) return;

    drawingRef.current = false;
    socket.emit("draw_end", { roomId });
  };

  const undo = () => {
    strokesRef.current.pop();
    redraw();
    socket.emit("draw_undo", { roomId });
  };

  const clearCanvas = () => {
    strokesRef.current = [];
    redraw();
    socket.emit("canvas_clear", { roomId });
  };

  useEffect(() => {
    const handleDrawData = (data: any) => {
      if (data.type === "start") {
        strokesRef.current.push({
          color: data.color,
          size: data.size,
          points: [data.point]
        });
        redraw();
      }

      if (data.type === "move") {
        const strokes = strokesRef.current;
        const currentStroke = strokes[strokes.length - 1];

        if (currentStroke) {
          currentStroke.points.push(data.point);
          redraw();
        }
      }
    };

    const handleUndo = () => {
      strokesRef.current.pop();
      redraw();
    };

    const handleClear = () => {
      strokesRef.current = [];
      redraw();
    };

    socket.on("draw_data", handleDrawData);
    socket.on("draw_undo", handleUndo);
    socket.on("canvas_clear", handleClear);

    return () => {
      socket.off("draw_data", handleDrawData);
      socket.off("draw_undo", handleUndo);
      socket.off("canvas_clear", handleClear);
    };
  }, [socket]);

  return (
    <div className="drawing-area">
      <div className="drawing-toolbar">
        <div className="tool-buttons">
          <button
            className={tool === "brush" ? "tool-active" : ""}
            onClick={() => setTool("brush")}
            title="Brush"
          >
            <Pencil size={18} />
          </button>

          <button
            className={tool === "eraser" ? "tool-active" : ""}
            onClick={() => setTool("eraser")}
            title="Eraser"
          >
            <Eraser size={18} />
          </button>

          <button onClick={undo} title="Undo">
            <Undo2 size={18} />
          </button>

          <button onClick={clearCanvas} title="Clear">
            <Trash2 size={18} />
          </button>
        </div>

        <div className="color-options">
          <Palette size={17} />
          {COLORS.map((item) => (
            <button
              key={item}
              className={`color-dot ${color === item ? "selected" : ""}`}
              style={{ background: item }}
              onClick={() => {
                setColor(item);
                setTool("brush");
              }}
              title={item}
            />
          ))}
        </div>

        <label className="brush-size">
          Size
          <input
            type="range"
            min="2"
            max="15"
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
          />
        </label>
      </div>

      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        className="game-canvas"
        onPointerDown={startDrawing}
        onPointerMove={moveDrawing}
        onPointerUp={stopDrawing}
        onPointerCancel={stopDrawing}
        onPointerLeave={stopDrawing}
      />
    </div>
  );
}

export default DrawingCanvas;
