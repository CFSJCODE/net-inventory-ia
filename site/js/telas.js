// Início → seção "Telas": abas com as capturas do painel (teclado: ← → Home End).
(() => {
  const tabs = document.getElementById("tabs");
  if (!tabs) return;
  const SHOTS = [
    { id: "inicio", label: "Início", url: "/", caption: "Tela inicial com o resumo da rede e um atalho para cada menu do painel, agora em vidro com micro-interações." },
    { id: "login", label: "Login", url: "/login", caption: "Acesso protegido por usuário e senha. No primeiro acesso você cria o administrador." },
    { id: "inventario", label: "Inventário", url: "/inventory", caption: "Todos os dispositivos da rede com tipo, fabricante, status, IPv4, IPv6 e MAC. Busca, filtros e scan sob demanda." },
    { id: "topologia", label: "Topologia", url: "/topology", caption: "Mapa interativo a partir do gateway. Ligações monitoradas ficam verdes ou vermelhas em tempo real." },
    { id: "ligacoes", label: "Ligações", url: "/topology/links", caption: "Cadastre os links importantes da rede: cada um é testado a cada 30 segundos, com latência e tempo fora do ar." },
    { id: "historico", label: "Histórico", url: "/history", caption: "Linha do tempo de tudo o que mudou: dispositivos novos, mudanças de IP e hostname, quedas e retornos — com resumo por IA." },
    { id: "users", label: "Usuários", url: "/users", caption: "Um acesso para cada pessoa da equipe, com perfil de Administrador, Operador ou Visualizador. Desativar bloqueia na hora, sem apagar." },
    { id: "dispositivo", label: "Dispositivo", url: "/devices/…", caption: "Detalhes de cada equipamento: apelido, tipo, notas, portas abertas e análise de segurança." },
  ];
  const img = document.getElementById("shot");
  const panel = document.getElementById("shot-panel");
  function show(i, { focusTab = false } = {}) {
    const s = SHOTS[i];
    img.src = `/screens/${s.id}.webp`;
    img.alt = `Tela ${s.label} do NetInventory`;
    img.style.animation = "none"; img.offsetHeight; img.style.animation = "";
    document.getElementById("shot-url").textContent = `http://192.168.15.10:3000${s.url}`;
    document.getElementById("shot-caption").textContent = s.caption;
    [...tabs.children].forEach((t, j) => {
      const selected = i === j;
      t.setAttribute("aria-selected", String(selected));
      t.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) t.focus();
    });
    panel?.setAttribute("aria-labelledby", `tab-${s.id}`);
  }
  SHOTS.forEach((s, i) => {
    const b = document.createElement("button");
    b.className = "tab"; b.type = "button"; b.role = "tab"; b.id = `tab-${s.id}`; b.textContent = s.label;
    b.tabIndex = i === 0 ? 0 : -1;
    b.onclick = () => show(i);
    b.addEventListener("keydown", (e) => {
      const last = SHOTS.length - 1;
      let next = null;
      if (e.key === "ArrowRight") next = i === last ? 0 : i + 1;
      else if (e.key === "ArrowLeft") next = i === 0 ? last : i - 1;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = last;
      if (next !== null) { e.preventDefault(); show(next, { focusTab: true }); }
    });
    tabs.append(b);
    new Image().src = `/screens/${s.id}.webp`;
  });
  show(0);
})();
