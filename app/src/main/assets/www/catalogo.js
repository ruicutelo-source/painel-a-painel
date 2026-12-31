/* Placas do catálogo Polyrey InfoGuide 2026 #3 (páginas 10 a 12). Medidas em mm.
   f: formatos [comprimento, largura, só estas espessuras]. orla: false = não leva orla (compactos e tampos prontos). */
(function (raiz) {
  const LINHAS = [
    // placas correntes no mercado (não são do catálogo Polyrey)
    { id: 'aglcru', g: 'Em cru', nome: 'Aglomerado em cru', marca: 'corrente', livre: true, esp: [8, 10, 12, 16, 19, 22, 25, 30], f: [[2800, 2070], [2440, 1220]], orla: false, cor: '#dcc398' },
    { id: 'mdfcru', g: 'Em cru', nome: 'MDF em cru', marca: 'corrente', livre: true, esp: [3, 5, 8, 10, 12, 16, 19, 22, 25, 30], f: [[2800, 2070], [2440, 1220]], orla: false, cor: '#c7a878' },
    { id: 'contra', g: 'Em cru', nome: 'Contraplacado', marca: 'corrente', livre: true, esp: [5, 10, 12, 15, 18, 21], f: [[2500, 1220], [2440, 1220]], orla: false, veio: true, cor: '#e0c08a' },
    { id: 'osb', g: 'Em cru', nome: 'OSB', marca: 'corrente', livre: true, esp: [9, 12, 15, 18, 22], f: [[2500, 1250], [2440, 1220]], orla: false, cor: '#d6ab5e' },
    { id: 'macica', g: 'Madeira', nome: 'Madeira maciça', marca: 'corrente', livre: true, esp: [16, 18, 20, 22, 27, 30, 40], f: [[2500, 1220], [2440, 597]], orla: false, veio: true, cor: '#d9ab6c' },
    { id: 'folh', g: 'Madeira', nome: 'Folheado de madeira', marca: 'corrente', livre: true, esp: [10, 16, 19, 22], f: [[2440, 1220]], orla: true, veio: true, cor: '#c4955a' },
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
  // o que o rolo oferece: [nome, linha, cor, tem veio]
  const ESTILOS = {
    'Em cru': [['Aglomerado em cru', 'aglcru', '#dcc398', 0], ['MDF em cru', 'mdfcru', '#c7a878', 0], ['Contraplacado', 'contra', '#e0c08a', 1], ['OSB', 'osb', '#d6ab5e', 0]],
    'Madeira': [['Pinho maciço', 'macica', '#e5bf80', 1], ['Carvalho maciço', 'macica', '#c69a62', 1], ['Faia maciça', 'macica', '#dcae7e', 1], ['Castanho maciço', 'macica', '#a87443', 1], ['Nogueira maciça', 'macica', '#7a5236', 1], ['Folheado de carvalho', 'folh', '#c9a26d', 1], ['Folheado de faia', 'folh', '#e0b88c', 1], ['Folheado de nogueira', 'folh', '#805940', 1]],
    'Melamina': [['Melamina branca', 'agl', '#f4f2ec', 0], ['Melamina bege', 'agl', '#e2d6bf', 0], ['Melamina cinza claro', 'agl', '#c9cccc', 0], ['Melamina cinza', 'agl', '#8f9595', 0], ['Melamina antracite', 'agl', '#474c50', 0], ['Melamina preta', 'agl', '#232527', 0], ['Melamina madeira', 'agl', '#c89560', 1], ['Melamina carvalho claro', 'agl', '#dcc19a', 1], ['Melamina nogueira', 'agl', '#80583a', 1], ['Melamina wengué', 'agl', '#4b352b', 1], ['Melamina azul', 'agl', '#4d7390', 0], ['Melamina verde', 'agl', '#728a70', 0], ['Melamina vermelha', 'agl', '#a8382f', 0]]
  };
  // medidas de placa correntes no mercado, para qualquer material
  const MERCADO = [[2800, 2070], [2750, 1830], [3050, 1220], [2500, 1250], [2500, 1220], [2440, 1220], [2440, 597], [1200, 600]];
  const linha = id => LINHAS.find(l => l.id === id);
  const formatos = (l, e) => l.f.filter(x => !x[2] || x[2].includes(e));
  // projetos antigos: a melamina que já lá estava passa a oferecer as espessuras do catálogo
  const linhaDe = m => m && (linha(m.linha) || (!m.linha && /^melamina/i.test(m.nome) ? linha('agl') : null));
  // compactos não se orlam; chapas muito finas também não
  const levaOrla = m => !m || (m.esp >= 5 && !(linha(m.linha) && !linha(m.linha).orla));
  raiz.Catalogo = { LINHAS, MERCADO, ESTILOS, linha, formatos, linhaDe, levaOrla };
  if (typeof module !== 'undefined') module.exports = raiz.Catalogo;
})(typeof window !== 'undefined' ? window : globalThis);
