const paths = {
  feed: 'M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h5',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  read: 'M3 12l5 5L21 5',
  pen: 'M4 20l5-1L20 8l-4-4L5 15z M13 7l4 4',
  profile: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21a8 8 0 0 1 16 0',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M15 15l6 6',
  comment: 'M3 4h18v12H9l-6 5z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2',
  plus: 'M12 4v16 M4 12h16'
}
export type IconName = keyof typeof paths
export default function Icon({name}: {name: IconName}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
