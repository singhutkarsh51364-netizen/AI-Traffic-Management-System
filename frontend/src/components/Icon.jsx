// Line icons on a 24 x 24 grid.
const paths = {
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 21 21',
  locate: 'M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 2v4M12 18v4M2 12h4M18 12h4',
  pin: 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  swap: 'M8 4v15M4 15l4 4 4-4M16 20V5M12 9l4-4 4 4',
  warning: 'M12 4 2.5 20h19zM12 10v4.5M12 17.4v.1',
  straight: 'M12 21V4M6 10l6-6 6 6',
  left: 'M19 20v-7a4 4 0 0 0-4-4H5M10 4 5 9l5 5',
  'slight left': 'M16 21v-7L7 5M7 12V5h7',
  'sharp left': 'M17 21V6L7 16M7 9v7h7',
  uturn: 'M17 21V9A5 5 0 0 0 7 9v8M3 13l4 4 4-4',
  roundabout: 'M10 21.5v-5.7a5.5 5.5 0 1 1 5.5-5.5H22M18.5 6.8l3.5 3.5-3.5 3.5'
}

function Icon({ name }) {
  // Right turns are left turns seen in a mirror. In India a U-turn goes right.
  const mirrored = name.includes('right') || name === 'uturn'
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={paths[name.replace('right', 'left')] ?? paths.straight}
        transform={mirrored ? 'matrix(-1 0 0 1 24 0)' : undefined}
      />
    </svg>
  )
}

export default Icon
