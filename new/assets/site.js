(() => {
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  class SiteHeader extends HTMLElement{
    connectedCallback(){
      const root=this.getAttribute('root')||'./',current=this.getAttribute('section')||'home';
      const items=[['research','Research'],['notes','Notes'],['lectures','Lectures'],['papers','Papers'],['about','About']];
      this.innerHTML='<header class="site-header"><a class="brand" href="'+esc(root)+'">Peng Zhou</a><nav class="site-nav" aria-label="Primary">'+
        items.map(([id,label])=>'<a href="'+esc(root+id+'/')+'"'+(current===id?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav></header>';
    }
  }
  class SiteFooter extends HTMLElement{
    connectedCallback(){
      const root=this.getAttribute('root')||'./';
      this.innerHTML='<footer class="site-footer"><span>Peng Zhou · symplectic geometry, microlocal sheaves, representation theory</span><span>'+
        '<a href="mailto:pzhou.math@gmail.com">pzhou.math@gmail.com</a> · <a href="'+esc(root+'lab/')+'">Lab</a></span></footer>';
    }
  }
  customElements.define('site-header',SiteHeader);customElements.define('site-footer',SiteFooter);
})();