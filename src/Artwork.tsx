// Original isometric layers and network diagram drawn at dashboard scale.
export function Artwork() {
  const face =
    'M120 103 Q107 96 120 89 L231 34 Q242 28 254 34 L366 89 Q379 96 366 103 L255 160 Q243 166 231 160 Z'
  const edge =
    'M113.5 96 L113.5 109 Q114 113 120 116 L231 173 Q243 179 255 173 L366 116 Q373 112 372.5 109 L372.5 96 L254 153 H231 Z'
  return (
    <svg className="art" viewBox="0 0 480 260" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="blue" x1="0" y1="0" x2=".9" y2="1">
          <stop stopColor="#84b4ff" />
          <stop offset=".48" stopColor="#417bfa" />
          <stop offset="1" stopColor="#174adb" />
        </linearGradient>
        <linearGradient id="edge">
          <stop stopColor="#3672f3" />
          <stop offset=".47" stopColor="#235ce6" />
          <stop offset=".51" stopColor="#1949ce" />
          <stop offset="1" stopColor="#1031af" />
        </linearGradient>
        <linearGradient id="frost" x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#b6d5ff" />
          <stop offset=".5" stopColor="#f8fcff" />
          <stop offset="1" stopColor="#aacaff" />
        </linearGradient>
        <linearGradient id="side">
          <stop stopColor="#92bcfb" />
          <stop offset=".45" stopColor="#cbddff" />
          <stop offset=".52" stopColor="#90b4f9" />
          <stop offset="1" stopColor="#608beb" />
        </linearGradient>
        <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#7ea8ef" opacity=".42" />
        </pattern>
        <filter id="shadow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        <g id="cube">
          <path d="M0 9 18 0 36 9 18 19Z" fill="#98c3ff" />
          <path d="M0 9 18 19 18 40 0 30Z" fill="#538efb" />
          <path d="M18 19 36 9 36 30 18 40Z" fill="url(#edge)" />
        </g>
        <g id="spark">
          <path d="M0 -10 Q1 -1 9 0 Q1 1 0 10 Q-1 1 -9 0 Q-1 -1 0 -10" fill="#5289ff" />
        </g>
      </defs>
      <path d="M49 43H442V224H49z" fill="url(#dots)" />
      <g stroke="#85adf4" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M160 131 42 188 83 208 117 191 169 218 209 197M316 163 404 119 450 143 403 167" />
        <path
          strokeDasharray="4 4"
          d="M136 134 71 101 71 60M326 108 409 68 409 37M164 67 116 44 76 64M306 201 372 233 425 206 425 160"
        />
        <circle cx="43" cy="188" r="4" fill="#fff" />
        <circle cx="448" cy="143" r="4" fill="#fff" />
        <circle cx="371" cy="233" r="3" fill="#6299ff" />
        <circle cx="70" cy="101" r="3" fill="#6299ff" />
      </g>
      <use href="#cube" transform="translate(53 38) scale(.91)" />
      <use href="#cube" transform="translate(389 26) scale(.62)" />
      <use href="#cube" transform="translate(386 160) scale(1.23)" />
      <use href="#spark" x="119" y="29" />
      <use href="#spark" x="338" y="33" />
      <use href="#spark" x="53" y="147" />
      <use href="#spark" x="143" y="222" />
      <use href="#spark" x="445" y="86" />
      <ellipse cx="247" cy="202" rx="107" ry="32" fill="#5287f6" filter="url(#shadow)" opacity=".28" />
      {[60, 29, -3].map((dy, i) => (
        <g key={dy} transform={'translate(0 ' + dy + ')'}>
          <path d={edge} fill={i === 2 ? 'url(#edge)' : 'url(#side)'} />
          <path
            d={face}
            fill={i === 2 ? 'url(#blue)' : 'url(#frost)'}
            stroke={i === 2 ? '#679cff' : '#fafcff'}
            strokeWidth="1.6"
          />
          {i < 2 && (
            <>
              <path
                d={face}
                transform="translate(28 -1) scale(.89)"
                fill="#2960d2"
                opacity=".48"
                filter="url(#shadow)"
              />
              <path
                d="M316 135 331 127 M336 124 339 122"
                stroke="#fff"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          )}
        </g>
      ))}
      <g stroke="#dbeeff" strokeWidth="2.6" strokeLinejoin="round">
        <path d="M174 95 210 64 252 84 289 66 316 95 273 121 221 125 174 95 252 84 273 121 289 66 M210 64 221 125 252 84 316 95 M174 95 273 121" />
      </g>
      {[
        [174, 95],
        [210, 64],
        [252, 84],
        [289, 66],
        [316, 95],
        [273, 121],
        [221, 125],
      ].map(([x, y], i) => (
        <g key={x}>
          <ellipse cx={x} cy={y + 3} rx={i === 2 ? 12 : 8} ry={i === 2 ? 9 : 6} fill="#96c4ff" />
          <ellipse cx={x} cy={y} rx={i === 2 ? 12 : 8} ry={i === 2 ? 9 : 6} fill="white" />
        </g>
      ))}
    </svg>
  )
}
