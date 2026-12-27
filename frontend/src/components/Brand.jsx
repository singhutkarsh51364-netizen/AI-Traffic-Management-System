function Brand({ heading: Heading = 'h1' }) {
  return (
    <div className="brand">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#1a5fe0" />
        <path d="M10 26 14 7h4l4 19z" fill="#ffffff" />
        <path d="M16 9v3M16 15v3.5M16 21.5V26" stroke="#1a5fe0" strokeWidth="1.8" />
      </svg>
      <Heading>Traffic Risk</Heading>
    </div>
  )
}

export default Brand
