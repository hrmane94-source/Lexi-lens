export type MascotState = "waiting" | "looking" | "thinking" | "speaking";

interface MascotProps {
  size?: number;
  wave?: boolean;
  label?: string;
  state?: MascotState;
  magnifyingGlass?: boolean;
}

export function Mascot({
  size = 160,
  wave = true,
  label = "Lexi the smiling book character",
  state = "waiting",
  magnifyingGlass = false,
}: MascotProps) {
  const isLooking = state === "looking";
  const isThinking = state === "thinking";
  const isSpeaking = state === "speaking";

  return (
    <div
      className={`inline-flex items-center justify-center select-none ${
        wave || isSpeaking ? "animate-mascot-bob" : ""
      }`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg
        viewBox="0 0 176 164"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft grounded shadow */}
        <ellipse cx="82" cy="144" rx="44" ry="8" fill="#E9DDBE" />

        {/* Waving left hand */}
        <g className={wave && !isThinking ? "animate-mascot-wave" : undefined}>
          <path
            d="M36 94 C24 90, 17 79, 19 68"
            stroke="#2E3440"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle
            cx="19"
            cy="65"
            r="9"
            fill="#F8D5C2"
            stroke="#2E3440"
            strokeWidth="4"
          />
          <path
            d="M15 64 C17 61, 21 61, 23 64"
            stroke="#2E3440"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.45"
          />
        </g>

        {/* Right hand (holding magnifying glass if enabled, or resting) */}
        {!magnifyingGlass ? (
          <>
            <path
              d="M126 96 C138 98, 144 107, 141 116"
              stroke="#2E3440"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle
              cx="140"
              cy="118"
              r="8.5"
              fill="#F8D5C2"
              stroke="#2E3440"
              strokeWidth="4"
            />
          </>
        ) : (
          <g className={isLooking ? "animate-mascot-look" : undefined}>
            {/* Arm reaching up to hold magnifying glass */}
            <path
              d="M125 94 C135 90, 142 84, 144 76"
              stroke="#2E3440"
              strokeWidth="5"
              strokeLinecap="round"
            />
            {/* Handle */}
            <path
              d="M143 75 L153 93"
              stroke="#2E3440"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M143 75 L153 93"
              stroke="#EBB89D"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {/* Hand gripping handle */}
            <circle
              cx="145"
              cy="78"
              r="8"
              fill="#F8D5C2"
              stroke="#2E3440"
              strokeWidth="3.8"
            />
            {/* Magnifying lens */}
            <circle
              cx="134"
              cy="53"
              r="20"
              fill="#DCECE0"
              fillOpacity="0.72"
              stroke="#2E3440"
              strokeWidth="4.5"
            />
            <circle
              cx="134"
              cy="53"
              r="14"
              fill="#FAF3E3"
              fillOpacity="0.55"
            />
            {/* Lens shine */}
            <path
              d="M125 46 C127 42, 132 40, 136 41"
              stroke="#FAF3E3"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Little legs */}
        <path
          d="M66 130 L66 140"
          stroke="#2E3440"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M98 130 L98 140"
          stroke="#2E3440"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <ellipse cx="63" cy="141" rx="8" ry="4.5" fill="#BFDCC8" stroke="#2E3440" strokeWidth="3" />
        <ellipse cx="101" cy="141" rx="8" ry="4.5" fill="#BFDCC8" stroke="#2E3440" strokeWidth="3" />

        {/* Round book body (back cover peeking) */}
        <rect
          x="33"
          y="35"
          width="98"
          height="96"
          rx="32"
          fill="#BFDCC8"
          stroke="#2E3440"
          strokeWidth="4.5"
        />

        {/* Soft peach front face cover */}
        <rect
          x="40"
          y="30"
          width="88"
          height="96"
          rx="30"
          fill="#F8D5C2"
          stroke="#2E3440"
          strokeWidth="4.5"
        />

        {/* Cream pages strip on right edge */}
        <rect
          x="114"
          y="40"
          width="11"
          height="76"
          rx="5"
          fill="#FAF3E3"
          stroke="#2E3440"
          strokeWidth="3"
        />
        <line x1="119.5" y1="48" x2="119.5" y2="108" stroke="#E9DDBE" strokeWidth="2" strokeLinecap="round" />

        {/* Sage book spine stripe */}
        <rect
          x="44"
          y="34"
          width="15"
          height="88"
          rx="10"
          fill="#BFDCC8"
        />
        <line
          x1="59"
          y1="34"
          x2="59"
          y2="122"
          stroke="#2E3440"
          strokeWidth="3"
        />

        {/* Cute sage bookmark ribbon peeking at top */}
        <path
          d="M90 31 L90 16 C90 13, 95 13, 98 16 L106 16 C109 16, 109 20, 106 22 L102 24 L102 31 Z"
          fill="#BFDCC8"
          stroke="#2E3440"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Friendly eyes reacting gently to state */}
        <g className={wave && !isLooking ? "animate-mascot-blink" : undefined}>
          <circle
            cx={isLooking ? 79 : isThinking ? 76 : 77}
            cy={isThinking ? 69 : 72}
            r={isLooking ? 5.6 : 5}
            fill="#2E3440"
          />
          <circle
            cx={isLooking ? 103 : isThinking ? 100 : 101}
            cy={isThinking ? 69 : 72}
            r={isLooking ? 5.6 : 5}
            fill="#2E3440"
          />
          <circle
            cx={isLooking ? 77.5 : 75.5}
            cy={isThinking ? 67.5 : 70.5}
            r="1.7"
            fill="#FAF3E3"
          />
          <circle
            cx={isLooking ? 101.5 : 99.5}
            cy={isThinking ? 67.5 : 70.5}
            r="1.7"
            fill="#FAF3E3"
          />
        </g>

        {/* Soft peach-deep rosy cheeks */}
        <ellipse cx="69" cy="83" rx="6" ry="3.5" fill="#EBB89D" />
        <ellipse cx="108" cy="83" rx="6" ry="3.5" fill="#EBB89D" />

        {/* Mouth by state */}
        {isSpeaking ? (
          <path
            d="M81 84 C84 95, 94 95, 97 84 Z"
            fill="#EBB89D"
            stroke="#2E3440"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        ) : isThinking ? (
          <path
            d="M82 87 C86 85, 92 85, 96 87"
            stroke="#2E3440"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M78 85 C83 94, 95 94, 100 85"
            stroke="#2E3440"
            strokeWidth="4"
            strokeLinecap="round"
          />
        )}

        {/* Gentle thinking dots above head */}
        {isThinking && (
          <g aria-hidden="true">
            <circle cx="119" cy="24" r="3" fill="#BFDCC8" stroke="#2E3440" strokeWidth="2" />
            <circle cx="129" cy="15" r="4" fill="#F8D5C2" stroke="#2E3440" strokeWidth="2" />
            <circle cx="141" cy="11" r="5" fill="#FAF3E3" stroke="#2E3440" strokeWidth="2" />
          </g>
        )}

        {/* Gentle sound-wave arcs while speaking */}
        {isSpeaking && (
          <g className="animate-sound-wave" aria-hidden="true">
            <path
              d="M150 58 C156 64, 156 76, 150 82"
              stroke="#2E3440"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M159 50 C168 60, 168 80, 159 90"
              stroke="#9FC4AA"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

