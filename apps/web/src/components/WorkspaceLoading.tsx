export function WorkspaceLoading(){
  return <div className="sq-route-loading" role="status" aria-busy="true" aria-label="Loading workspace"><p className="sq-kicker">Loading workspace</p><div className="sq-loading-line"/><div className="sq-loading-grid"><div/><div/><div/></div><div className="sq-loading-panel"/><span className="sr-only">Retrieving the latest workspace state…</span></div>;
}
