/* Placas do catálogo Polyrey InfoGuide 2026 #3 (páginas 10 a 12). Medidas em mm.
   f: formatos [comprimento, largura, só estas espessuras]. orla: false = não leva orla (compactos e tampos prontos). */
(function (raiz) {
  const LINHAS = [
    { id: 'agl', g: 'Melamina', nome: 'Melamina aglomerado', marca: 'Panoprey', esp: [8, 12, 16, 19, 25, 30], f: [[2800, 2070]], orla: true, cor: '#eee9df' },
    { id: 'mdf', g: 'Melamina', nome: 'Melamina MDF', marca: 'Panoprey MDF', esp: [12, 16, 19], f: [[2800, 2070]], orla: true, cor: '#eee9df' },
    { id: 'touch', g: 'Melamina', nome: 'Acrílico mate Touch', marca: 'Panoprey Touch', esp: [19], f: [[2800, 2070]], orla: true, cor: '#dcdcd8' },
    { id: 'hpl', g: 'Termolaminado colado em painel', nome: 'Termolaminado HPL em painel', marca: 'Polyprey', esp: [19.6, 20], f: [[3070, 1240], [3050, 1240, [19.6]], [3050, 1300, [20]]], orla: true, cor: '#d9c7a8', nota: '19,6 é o normal; 20 é só para os acabamentos BRI e TCC.' },
    { id: 'hplmono', g: 'Termolaminado colado em painel', nome: 'Termolaminado Monochrom em painel', marca: 'Monochrom Polyprey', esp: [19.8, 20.4], f: [[3070, 1240]], orla: true, cor: '#e6e6e2' },
    { id: 'metal', g: 'Termolaminado colado em painel', nome: 'Metal em painel', marca: 'Panométal', esp: [19.8], f: [[3050, 1220]], orla: true, cor: '#aeb3b5' },
    { id: 'comp', g: 'Compacto HPL', nome: 'Compacto', marca: 'Reysipur', esp: [4, 6, 8, 10, 12.5, 13, 13.8], orla: false, cor: '#8d8a84', nota: '13 e 13,8 são exclusivos para cabines.',
      f: [[3070, 1320, [4, 6, 8, 10, 12.5]], [3070, 1240, [4, 6, 8, 10, 12.5]], [2150, 970, [4, 6, 8, 10, 12.5]], [2600, 1930, [6, 8, 10, 12.5, 13, 13.8]], [2600, 2050], [3660, 1510], [4120, 1510, [4, 6, 8, 10, 12.5, 13]]] },
    { id: 'compmono', g: 'Compacto HPL', nome: 'Compacto Monochrom', marca: 'Monochrom Compact', esp: [6, 8, 10, 12.5], f: [[3070, 1320], [3050, 1320], [2600, 2050]], orla: false, cor: '#e6e6e2', nota: '2600 × 2050 só no decorativo B170.' },
    { id: 'compres', g: 'Compacto HPL', nome: 'Compacto Reysitop', marca: 'Reysitop', esp: [6, 8, 10, 12.5], f: [[3070, 1320]], orla: false, cor: '#5a5856' },
    { id: 'tampo', g: 'Tampos de cozinha', nome: 'Tampo de cozinha', marca: 'Polyform', esp: [38], f: [[3070, 650], [4120, 650], [4120, 900]], orla: true, cor: '#cdbb9c' },
    { id: 'tampomono', g: 'Tampos de cozinha', nome: 'Tampo compacto Monochrom', marca: 'Monochrom Compact', esp: [6, 12.5], f: [[3050, 640]], orla: false, cor: '#e6e6e2' },
    { id: 'tampores', g: 'Tampos de cozinha', nome: 'Tampo compacto Reysitop', marca: 'Reysitop', esp: [12.5], f: [[3050, 640]], orla: false, cor: '#5a5856' },
    { id: 'wet', g: 'Revestimento de parede', nome: 'Painel estanque', marca: 'Wetwall Nuance', esp: [11.7], f: [[2600, 1200], [2600, 600]], orla: false, cor: '#c9d3d4' },
    { id: 'alloy', g: 'Revestimento de parede', nome: 'Alumínio composto', marca: 'Alloy', esp: [4], f: [[3050, 750]], orla: false, cor: '#aeb3b5' }
  ];
  // medidas de placa correntes no mercado, para qualquer material
  const MERCADO = [[2800, 2070], [2750, 1830], [3050, 1220], [2500, 1250], [2500, 1220], [2440, 1220], [2440, 597], [1200, 600]];
  const linha = id => LINHAS.find(l => l.id === id);
  const formatos = (l, e) => l.f.filter(x => !x[2] || x[2].includes(e));
  // projetos antigos: a melamina que já lá estava passa a oferecer as espessuras do catálogo
  const linhaDe = m => m && (linha(m.linha) || (!m.linha && /^melamina/i.test(m.nome) ? linha('agl') : null));
  // compactos não se orlam; chapas muito finas também não
  const levaOrla = m => !m || (m.esp >= 5 && !(linha(m.linha) && !linha(m.linha).orla));
  raiz.Catalogo = { LINHAS, MERCADO, linha, formatos, linhaDe, levaOrla };
  if (typeof module !== 'undefined') module.exports = raiz.Catalogo;
})(typeof window !== 'undefined' ? window : globalThis);
