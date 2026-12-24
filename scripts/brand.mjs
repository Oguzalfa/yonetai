// Two inks for the portal, legacy workspaces and generated print sheets.
const navy='12306b',white='ffffff';
function tone(r,g,b){
  return .213*r+.715*g+.072*b < 157 ? navy : white;
}
function hexColor(input){
  const full=input.length<=4?Array.from(input,c=>c+c).join(''):input;
  return '#'+tone(...Buffer.from(full.slice(0,6),'hex'))+full.slice(6);
}
// Match style declarations only. Leave selectors, URLs, comments, entities and strings untouched.
const literal=/url\((?:[^)"']|"[^"]*"|'[^']*')*\)|\/\*[\s\S]*?\*\/|"[^"]*"|'[^']*'|#([a-f\d]{8}|[a-f\d]{6}|[a-f\d]{3,4})\b|rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)([^)]*)\)/gi;
export function brandCSS(css){
  return css.replace(literal,(match,hex,r,g,b,alpha,offset)=>{
    if(hex){
      // A selector precedes a block, declarations lead to a semicolon or closing brace.
      const end=offset+match.length;
      if(/^[^{};]*\{/.test(css.slice(end)))return match;
      if(/--[a-z-]*(?:edge|border|line)\s*:\s*$/i.test(css.slice(Math.max(0,offset-44),offset)))return '#'+navy;
      if(/(?:^|[;{])\s*(?:color|caret-color)\s*:\s*$/i.test(css.slice(Math.max(0,offset-24),offset))&&
        /^([789][0-9a-f]){2}/i.test(hex))return '#'+navy;
      return hexColor(hex);
    }
    if(r===undefined)return match;
    const rgb=Buffer.from(tone(+r,+g,+b),'hex').join(',');
    return (alpha?'rgba(':'rgb(')+rgb+alpha+')';
  });
}
// These three print generators hold CSS in JS strings, not external sheets.
export function brandPrint(source){
  return source.replace(/(\b(?:color|background|border(?:-\w+)?)\s*:\s*(?:[\d.]+(?:px|pt)\s+(?:solid|dotted|dashed)\s+)?)#([a-f\d]{6}|[a-f\d]{3})\b/gi,(_,prefix,hex)=>prefix+(/^border/i.test(prefix)?'#'+navy:hexColor(hex)));
}
