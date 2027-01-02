(() => {
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug=s=>s.toLowerCase().replace(/[^a-z0-9\s-]/g,'').trim().replace(/\s+/g,'-').replace(/-+/g,'-');
  function inline(src){
    const stash=[];
    src=src.replace(/`([^`]+)`/g,(_,x)=>{const i=stash.push('<code>'+esc(x)+'</code>')-1;return '\u0000'+i+'\u0000';});
    src=esc(src);
    src=src.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,'<img src="$2" alt="$1" loading="lazy">');
    src=src.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,'<a href="$2">$1</a>');
    src=src.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
    src=src.replace(/(^|[\s(])\*([^*\n]+)\*/g,'$1<em>$2</em>');
    src=src.replace(/\u0000(\d+)\u0000/g,(_,i)=>stash[Number(i)]);
    return src;
  }
  function render(md){
    const lines=md.replace(/\r\n?/g,'\n').split('\n'),out=[],toc=[];let i=0,list=null;
    const close=()=>{if(list){out.push('</'+list+'>');list=null;}};
    while(i<lines.length){
      let line=lines[i];
      if(/^\`\`\`/.test(line)){
        close(); const lang=line.slice(3).trim(),buf=[]; i++;
        while(i<lines.length&&!/^\`\`\`/.test(lines[i]))buf.push(lines[i++]);
        i++; const body=buf.join('\n');
        if(lang==='tikz-cd'||lang==='tikz'){
          const content=(lang==='tikz-cd'?'\\usepackage{tikz-cd}\n':'')+body;
          out.push('<div class="tikz-block"><script type="text/tikz">'+content.replace(/<\\/script/gi,'<\\\\/script')+'</script></div>');
        }else if(lang==='youtube'){
          const m=body.trim().match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([A-Za-z0-9_-]{6,})/);
          out.push(m?'<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/'+m[1]+'" title="YouTube video" loading="lazy" allowfullscreen></iframe></div>':'<pre><code>'+esc(body)+'</code></pre>');
        }else out.push('<pre><code>'+esc(body)+'</code></pre>');
        continue;
      }
      if(!line.trim()){close();i++;continue;}
      const h=line.match(/^(#{1,4})\s+(.+)$/);
      if(h){close();const level=h[1].length,id=slug(h[2])||('section-'+i);out.push('<h'+level+' id="'+id+'">'+inline(h[2])+'</h'+level+'>');if(level===2||level===3)toc.push({level,id,text:h[2].replace(/[\*_`]/g,'')});i++;continue;}
      if(/^>\s?/.test(line)){close();const b=[];while(i<lines.length&&/^>\s?/.test(lines[i]))b.push(lines[i++].replace(/^>\s?/,''));out.push('<blockquote><p>'+inline(b.join(' '))+'</p></blockquote>');continue;}
      const ul=line.match(/^\s*[-*]\s+(.+)$/),ol=line.match(/^\s*\d+\.\s+(.+)$/);
      if(ul||ol){const type=ul?'ul':'ol';if(list!==type){close();out.push('<'+type+'>');list=type;}out.push('<li>'+inline((ul||ol)[1])+'</li>');i++;continue;}
      close();const p=[line];i++;
      while(i<lines.length&&lines[i].trim()&&!/^(#{1,4})\s/.test(lines[i])&&!/^\`\`\`/.test(lines[i])&&!/^\s*[-*]\s+/.test(lines[i])&&!/^\s*\d+\.\s+/.test(lines[i])&&!/^>\s?/.test(lines[i]))p.push(lines[i++]);
      const text=p.join(' ');
      const image=text.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      out.push(image?'<figure><img src="'+esc(image[2])+'" alt="'+esc(image[1])+'" loading="lazy">'+(image[1]?'<figcaption>'+inline(image[1])+'</figcaption>':'')+'</figure>':'<p>'+inline(text)+'</p>');
    }
    close();return {html:out.join('\n'),toc};
  }
  function loadKatex(){
    const css=document.createElement('link');css.rel='stylesheet';css.href='https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css';document.head.append(css);
    const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js';s.onload=()=>{
      const a=document.createElement('script');a.src='https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js';a.onload=()=>window.renderMathInElement?.(document.querySelector('.reading'),{delimiters:[{left:'$$',right:'$$',display:true},{left:'\\[',right:'\\]',display:true},{left:'$',right:'$',display:false},{left:'\\(',right:'\\)',display:false}],throwOnError:false});document.head.append(a);
    };document.head.append(s);
  }
  function loadTikz(){if(!document.querySelector('script[type="text/tikz"]'))return;const c=document.createElement('link');c.rel='stylesheet';c.href='https://tikzjax.com/v1/fonts.css';document.head.append(c);const s=document.createElement('script');s.src='https://tikzjax.com/v1/tikzjax.js';document.head.append(s);}
  async function boot(){const host=document.querySelector('[data-markdown-src]');if(!host)return;try{const r=await fetch(host.dataset.markdownSrc,{cache:'no-cache'});if(!r.ok)throw Error(r.status+' '+r.statusText);const x=render(await r.text());host.innerHTML=x.html;const t=document.querySelector('[data-toc]');if(t&&x.toc.length)t.innerHTML='<strong>On this page</strong>'+x.toc.map(e=>'<a href="#'+e.id+'"'+(e.level===3?' style="padding-left:12px"':'')+'>'+esc(e.text)+'</a>').join('');loadKatex();loadTikz();}catch(e){host.innerHTML='<p>Could not load this note: '+esc(e.message)+'</p>';}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();