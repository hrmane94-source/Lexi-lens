interface MascotProps {
  size?: number;
  wave?: boolean;
  label?: string;
}

export function Mascot({
  size = 160,
  wave = true,
  label = "Lexi the smiling book character",
}: MascotProps) {
  return (
    <div
      className={`inline-flex items-center justify-center select-none ${
        wave ? "animate-mascot-bob" : ""
      }`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg
        viewBox="0 0 160 160"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft grounded shadow */}
        <ellipse cx="82" cy="142" rx="44" ry="8" fill="#E9DDBE" />

        {/* Waving left hand */}
        <g className={wave ? "animate-mascot-wave" : undefined}>
          <path
            d="M36 92 C24 88, 17 77, 19 66"
            stroke="#2E3440"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle
            cx="19"
            cy="63"
            r="9"
            fill="#F8D5C2"
            stroke="#2E3440"
            strokeWidth="4"
          />
          <path
            d="M15 62 C17 59, 21 59, 23 62"
            stroke="#2E3440"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.45"
          />
        </g>

        {/* Resting right hand */}
        <path
          d="M126 94 C138 96, 144 105, 141 114"
          stroke="#2E3440"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle
          cx="140"
          cy="116"
          r="8.5"
          fill="#F8D5C2"
          stroke="#2E3440"
          strokeWidth="4"
        />

        {/* Little legs */}
        <path
          d="M66 128 L66 138"
          stroke="#2E3440"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M98 128 L98 138"
          stroke="#2E3440"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <ellipse cx="63" cy="139" rx="8" ry="4.5" fill="#BFDCC8" stroke="#2E3440" strokeWidth="3" />
        <ellipse cx="101" cy="139" rx="8" ry="4.5" fill="#BFDCC8" stroke="#2E3440" strokeWidth="3" />

        {/* Round book body (back cover peeking) */}
        <rect
          x="33"
          y="33"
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
          y="28"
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
          y="38"
          width="11"
          height="76"
          rx="5"
          fill="#FAF3E3"
          stroke="#2E3440"
          strokeWidth="3"
        />
        <line x1="119.5" y1="46" x2="119.5" y2="106" stroke="#E9DDBE" strokeWidth="2" strokeLinecap="round" />

        {/* Sage book spine stripe */}
        <rect
          x="44"
          y="32"
          width="15"
          height="88"
          rx="10"
          fill="#BFDCC8"
        />
        <line
          x1="59"
          y1="32"
          x2="59"
          y2="120"
          stroke="#2E3440"
          strokeWidth="3"
        />

        {/* Cute sage bookmark ribbon peeking at top */}
        <path
          d="M90 29 L90 14 C90 11, 95 11, 98 14 L106 14 C109 14, 109 18, 106 20 L102 22 L102 29 Z"
          fill="#BFDCC8"
          stroke="#2E3440"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Friendly eyes */}
        <g className={wave ? "animate-mascot-blink" : undefined}>
          <circle cx="77" cy="70" r="5" fill="#2E3440" />
          <circle cx="101" cy="70" r="5" fill="#2E3440" />
          <circle cx="75.5" cy="68.5" r="1.6" fill="#FAF3E3" />
          <circle cx="99.5" cy="68.5" r="1.6" fill="#FAF3E3" />
        </g>

        {/* Soft peach-deep rosy cheeks */}
        <ellipse cx="69" cy="81" rx="6" ry="3.5" fill="#EBB89D" />
        <ellipse cx="108" cy="81" rx="6" ry="3.5" fill="#EBB89D" />

        {/* Gentle warm smile */}
        <path
          d="M78 83 C83 92, 95 92, 100 83"
          stroke="#2E3440"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
