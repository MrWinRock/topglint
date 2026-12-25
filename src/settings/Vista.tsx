/** The preview wallpaper picks up the island accent at the horizon. */
export function Vista() {
  return (
    <svg className="vista" viewBox="0 0 360 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#151631" />
          <stop offset=".29" stopColor="#514e91" />
          <stop offset=".56" stopColor="currentColor" />
          <stop offset=".64" stopColor="#ffdfbc" />
          <stop offset=".65" stopColor="#817293" />
          <stop offset="1" stopColor="#101328" />
        </linearGradient>
        <radialGradient id="haze">
          <stop stopColor="#fff7cf" />
          <stop offset=".38" stopColor="currentColor" stopOpacity=".65" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="reflection" x2="0" y2="1">
          <stop stopColor="#fff0c6" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
        <path id="pine" d="M0-58 5-40 3-42 9-28 5-30 13-14 8-17 16 0H-16L-8-17-13-14-5-30-9-28-3-42-5-40Z" />
      </defs>
      <path fill="url(#sky)" d="M0 0H360V500H0Z"/>
      <circle cx="225" cy="246" r="156" fill="url(#haze)" />
      <circle cx="225" cy="246" r="38" fill="#fff5d8" />
      {Array.from({length: 60}, (_, i) => (
        <circle key={i} cx={(i * 137) % 360} cy={(i * i * 17) % 193} r={i % 4 === 0 ? 1 : .55} fill="#fff" opacity=".65"/>
      ))}
      <path fill="#fff" opacity=".31" d="M0 212Q70 194 164 211L62 210ZM360 232L182 239 302 231ZM35 244L192 248 121 242Z"/>
      <path fill="#826285" opacity=".6" d="M0 218 45 257 82 247 131 277 163 268 224 295 256 268 268 272 326 206 360 222V325H0Z"/>
      <path fill="#51486d" d="M0 250 65 266 102 292 149 286 186 303 208 300 228 314 285 291 314 257 360 240V325H0Z"/>
      <path fill="#2b3053" d="M0 231 48 271 79 274 145 313 212 324H0ZM360 271 306 295 283 295 245 323H360Z"/>
      <path fill="url(#reflection)" d="M210 325h32l-6 3 27 1-57 2 16 2-23 2 49 1-17 2 29 2-62 2 33 3-40 3 62 1-26 4 32 4-67 1 41 6-31 3 55 2-39 6 55 4-92 2 57 5-62 9 103 4H165Z"/>
      {Array.from({length: 56}, (_, i) => (
        <path key={i} d={`M${(i * 67) % 360} ${326 + i * 1.5}h${6 + i % 23}`} stroke="#fff2dc" opacity=".25"/>
      ))}
      <g fill="#10172e">
        <path d="M0 316 75 344 109 365 166 372 105 379 0 388ZM360 324 301 351 254 358 360 373Z"/>
        {Array.from({length: 26}, (_, i) => (
          <use key={i} href="#pine" transform={`translate(${i * 5} ${320 + i * 2.1}) scale(${(27 - i) * (.03 + (i * 7 % 5) / 100)})`}/>
        ))}
        <path d="M0 368Q75 392 131 397T360 366V500H0Z"/>
      </g>
    </svg>
  );
}
