// One navy scale for the legacy workspaces, portal and printable styles.
// Preserve opacity, including the overlays on the building photograph.
const stops=[
  [38,'102654'],[66,'12306b'],[100,'204584'],[123,'506587'],
  [153,'7389ad'],[181,'97afd3'],[199,'b7d1f5'],[216,'cbd9ee'],
  [230,'dde6f4'],[240,'e8eef8'],[247,'f1f5fb'],[254,'f7f9fd'],[255,'ffffff']
];
const approved=new Set(stops.map(([,hex])=>hex));
function tone(r,g,b){
  if(r===255&&g===255&&b===255)return 'ffffff';
  // Keep light status panels pale even when the old background was peach.
  if(r>g&&r>230&&g>215&&b>200)return 'e8eef8';
  const value=.213*r+.715*g+.072*b;
  return stops.find(([limit])=>value<=limit)[1];
}
function hexColor(input){
  const full=input.length<=4?Array.from(input,c=>c+c).join(''):input;
  const rgb=full.slice(0,6).toLowerCase();
  const mapped=approved.has(rgb)?rgb:tone(...Buffer.from(rgb,'hex'));
  return '#'+mapped+full.slice(6);
}
// Match style declarations only. Leave selectors, URLs, comments, entities and strings untouched.
const literal=/url\((?:[^)"']|"[^"]*"|'[^']*')*\)|\/\*[\s\S]*?\*\/|"[^"]*"|'[^']*'|#([a-f\d]{8}|[a-f\d]{6}|[a-f\d]{3,4})\b|rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)([^)]*)\)/gi;
export function brandCSS(css){
  return css.replace(literal,(match,hex,r,g,b,alpha,offset)=>{
    if(hex){
      // A selector precedes a block, declarations lead to a semicolon or closing brace.
      const end=offset+match.length;
      if(/^[^{};]*\{/.test(css.slice(end)))return match;
      const mapped=hexColor(hex);
      if(/(?:^|[;{])\s*color\s*:\s*$/i.test(css.slice(Math.max(0,offset-24),offset))&&
        ['#7389ad','#97afd3'].includes(mapped))return '#506587';
      return mapped;
    }
    if(r===undefined)return match;
    const rgb=Buffer.from(tone(+r,+g,+b),'hex').join(',');
    return (alpha?'rgba(':'rgb(')+rgb+alpha+')';
  });
}
// These three print generators hold CSS in JS strings, not external sheets.
export function brandPrint(source){
  return source.replace(/(\b(?:color|background|border(?:-\w+)?)\s*:\s*(?:[\d.]+(?:px|pt)\s+(?:solid|dotted|dashed)\s+)?)#([a-f\d]{6}|[a-f\d]{3})\b/gi,(_,prefix,hex)=>prefix+hexColor(hex));
}
