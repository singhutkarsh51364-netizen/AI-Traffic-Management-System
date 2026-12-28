// The background of the login page: a night street map with one route on it.
// The route uses the same risk colours as the app.
const route = 'M150 905C190 800 250 770 330 742S470 690 480 600 440 420 520 330 760 230 900 250s230 30 320-30 110-50 210-50'

const mainRoads = [
  'M-40 700C240 640 420 760 720 720s560-160 940-90',
  'M-40 260C200 330 380 200 640 170s620 90 1020-60',
  'M300-40C350 220 250 480 340 742s60 220 40 300',
  'M1250-40c-60 200 60 380 10 580s-120 340-90 500'
]

function LoginScene() {
  return (
    <svg
      className="login-scene"
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="night" cx="0.5" cy="0.45" r="0.8">
          <stop offset="0" stopColor="#1d56b8" />
          <stop offset="0.5" stopColor="#123a80" />
          <stop offset="1" stopColor="#0a2150" />
        </radialGradient>
        <pattern id="streets" width="150" height="110" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)">
          <path d="M0 0h150M0 62h96M0 0v110M96 0v110M96 34h54" fill="none" stroke="#7fa9f5" strokeWidth="3" opacity="0.2" />
        </pattern>
      </defs>

      <rect width="1600" height="1000" fill="url(#night)" />
      <rect width="1600" height="1000" fill="url(#streets)" />

      <path d="M-40 470C160 420 240 560 430 540s260-120 460-60 260 160 440 110 200-120 320-100v110c-120-20-170 60-310 100s-270-60-460-120-250 40-420 70S160 540-40 590z" fill="#0b2a63" />
      <path d="M1330 690l170-40 60 150-190 60z" fill="#1c6f6a" opacity="0.55" />
      <path d="M60 90l150-40 50 130-170 40z" fill="#1c6f6a" opacity="0.55" />
      <path d="M560 850l190-30 30 110-200 40z" fill="#1c6f6a" opacity="0.4" />

      {mainRoads.map(road => (
        <g key={road} fill="none" strokeLinecap="round">
          <path d={road} stroke="#0a2150" strokeWidth="20" opacity="0.6" />
          <path d={road} stroke="#6f97e0" strokeWidth="11" opacity="0.6" />
        </g>
      ))}

      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={route} stroke="#5f9bff" strokeWidth="34" opacity="0.22" />
        <path d={route} stroke="#ffffff" strokeWidth="17" />
        <path d={route} stroke="#3f83ff" strokeWidth="11" />
        <path d={route} pathLength="100" stroke="#22b563" strokeWidth="11" strokeDasharray="7 200" strokeDashoffset="-8" />
        <path d={route} pathLength="100" stroke="#f5c02c" strokeWidth="11" strokeDasharray="7 200" strokeDashoffset="-31" />
        <path d={route} pathLength="100" stroke="#e5352b" strokeWidth="11" strokeDasharray="7 200" strokeDashoffset="-79" />
        <path className="scene-car" d={route} pathLength="100" stroke="#ffffff" strokeWidth="13" strokeDasharray="1.2 98.8" />
      </g>

      <circle cx="150" cy="905" r="20" fill="#ffffff" />
      <circle cx="150" cy="905" r="11" fill="#1a5fe0" />

      <path d="M1430 170s-34-37-34-64a34 34 0 0 1 68 0c0 27-34 64-34 64z" fill="#e5352b" stroke="#ffffff" strokeWidth="4" />
      <circle cx="1430" cy="106" r="12" fill="#ffffff" />

      <g transform="translate(1160 158)">
        <path d="M0-42 44 34H-44z" fill="#e5352b" stroke="#ffffff" strokeWidth="6" strokeLinejoin="round" />
        <path d="M0-16v24" stroke="#ffffff" strokeWidth="7" strokeLinecap="round" />
        <circle cy="22" r="4.500" fill="#ffffff" />
      </g>
    </svg>
  )
}

export default LoginScene
