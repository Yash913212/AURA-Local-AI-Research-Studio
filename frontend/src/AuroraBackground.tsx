// The architectural theme uses a flat backdrop. Avoid running hidden particle
// canvases and pointer listeners behind the workspaces.
export default function AuroraBackground(){
  return <div className="aurora-background" data-testid="aurora-background" aria-hidden="true"/>
}
