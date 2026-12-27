// A drawing of a road at sunrise, for the login page.
function LoginScene() {
  return (
    <svg
      className="login-scene"
      viewBox="0 0 900 1000"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b4f9c" />
          <stop offset="0.55" stopColor="#7fb2e5" />
          <stop offset="1" stopColor="#ffe0b0" />
        </linearGradient>
        <linearGradient id="road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b6b7d" />
          <stop offset="1" stopColor="#26323f" />
        </linearGradient>
      </defs>
      <rect width="900" height="1000" fill="url(#sky)" />
      <circle cx="610" cy="520" r="64" fill="#fff3d1" />
      <path d="M0 560 150 450l110 80 140-130 170 150 120-80 210 110v460H0z" fill="#7f9fc4" />
      <path d="M0 610q170-90 340-30t330-20 230 20v420H0z" fill="#4f8a78" />
      <path d="M0 680q220-70 430-20t470-40v380H0z" fill="#2f6d58" />
      <path d="M452 640c-60 40 90 70 40 130S250 860 130 1000h640c-20-120 0-170-60-230s-190-90-240-130z" fill="url(#road)" />
      <path d="M452 640c-60 40 90 70 40 130S250 860 130 1000h22c120-130 310-170 356-228s-70-92-40-132z" fill="#f2f5f7" opacity="0.85" />
      <path className="scene-line" d="M462 642c-20 45 130 75 110 135S440 890 430 1000" fill="none" stroke="#ffd54a" strokeWidth="9" strokeDasharray="34 30" />
      <path d="M0 830q90-60 190-30 40 90-60 200H0z" fill="#1f5140" />
      <path d="M900 760q-110 0-150 80t60 160h90z" fill="#1f5140" />
      <g>
        <rect x="716" y="640" width="10" height="190" fill="#c9d3dc" />
        <path d="M721 520 798 652H644z" fill="#ffffff" />
        <path d="M721 538 784 644H658z" fill="#d93025" />
        <path d="M721 560 768 636H674z" fill="#ffffff" />
        <path d="M717 580h8l-2 32h-4z" fill="#10243a" />
        <circle cx="721" cy="622" r="5" fill="#10243a" />
      </g>
    </svg>
  )
}

export default LoginScene
