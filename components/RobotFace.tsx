"use client";

type Mode = "idle" | "listening" | "thinking" | "speaking";

interface RobotFaceProps {
    mode: Mode;
    onClick: () => void;
}

export default function RobotFace({ mode, onClick }: RobotFaceProps) {
    return (
        <div
            className="robot-face"
            data-mode={mode}
            onClick={onClick}
            role="button"
            tabIndex={0}
            aria-label={`Robot face — current state: ${mode}. Click to toggle listening.`}
            onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onClick();
                }
            }}
        >
            <div className="eyes">
                <div className="eye" />
                <div className="eye" />
            </div>
            <div className="mouth" />
        </div>
    );
}
