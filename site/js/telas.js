// Início → seção "Telas": abas com as capturas do painel (teclado: ← → Home End).
(() => {
  const tabs = document.getElementById("tabs");
  if (!tabs) return;
  const SHOTS = [
    { id: "inicio", label: "Início", url: "/", caption: "A tela inicial resume a rede em três números (dispositivos, online agora e ligações fora do ar) e leva a cada menu do painel." },
    { id: "inventario", label: "Inventário", url: "/inventory", caption: "Todos os dispositivos da rede com tipo, fabricante, status, IPv4, IPv6 e MAC. Busca, filtros, scan sob demanda e identificação com IA." },
    { id: "topologia", label: "Topologia", url: "/topology", caption: "Mapa interativo a partir do gateway. Ligações monitoradas ficam verdes ou vermelhas em tempo real." },
    { id: "ligacoes", label: "Ligações", url: "/topology/links", caption: "Os links importantes da rede: cada um é testado a cada 30 segundos, com latência e tempo fora do ar." },
    { id: "dispositivo", label: "Dispositivo", url: "/devices/…", caption: "Detalhes de cada aparelho: apelido, tipo, onde está ligado, notas, portas abertas e análise de segurança." },
    { id: "equipamento", label: "Equipamento", url: "/equipment/…", caption: "Switches e roteadores por SNMP: erros e descartes por porta, latência até o switch e até o gateway, na mesma linha do tempo." },
    { id: "status", label: "Status global", url: "/status", caption: "Status oficial de nuvens, CDNs, IA e plataformas, com latência, rota e incidentes, para saber se o problema é seu ou do serviço." },
    { id: "historico", label: "Histórico", url: "/history", caption: "Linha do tempo de tudo o que mudou: dispositivos novos, mudanças de IP e hostname, quedas e retornos, com resumo por IA." },
    { id: "alertas", label: "Alertas", url: "/alerts", caption: "Alertas por e-mail com limites de CPU, memória, temperatura, latência e perda de pacotes para cada equipamento vigiado." },
    { id: "users", label: "Usuários", url: "/users", caption: "Um acesso para cada pessoa da equipe, com perfil de Administrador, Operador ou Visualizador. Desativar bloqueia na hora, sem apagar." },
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
