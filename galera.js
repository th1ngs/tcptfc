import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { CAIXAS, MAX_FRASE, MAX_NOME, PARTES, PREMIOS, TROCO, raridade } from './public/caras.js';

const MAX_GALERA = 60;
const MOEDAS_DE_CHEGADA = 60; // dá pra abrir duas caixas logo de cara
const MAX_MOEDAS = 99_999;

const limparTexto = (texto, max) => String(texto ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, max).trim();
export const limparNome = (nome) => limparTexto(nome, MAX_NOME);

// Moeda e peça rara nunca vêm do celular: `tem` é o que já tava guardado aqui.
export function limparPersonagem(dados, tem) {
  const nome = limparNome(dados?.nome);
  if (!nome) return null;
  const moedas = Number.isInteger(tem?.moedas) ? Math.min(MAX_MOEDAS, Math.max(0, tem.moedas)) : MOEDAS_DE_CHEGADA;
  const itens = Array.isArray(tem?.itens) ? PREMIOS.map((p) => p.id).filter((id) => tem.itens.includes(id)) : [];
  const limpo = { nome, frase: limparTexto(dados.frase, MAX_FRASE) };
  for (const [parte, quantas] of Object.entries(PARTES)) {
    const n = dados[parte];
    const existe = Number.isInteger(n) && n >= 0 && n < quantas;
    limpo[parte] = existe && (!raridade(parte, n) || itens.includes(`${parte}:${n}`)) ? n : 0;
  }
  return { ...limpo, moedas, itens };
}

// Os personagens ficam num arquivo do projeto, um por linha, que dá pra editar na mão. Sem arquivo, só na memória.
export class Galera {
  constructor(arquivo = null) {
    this.arquivo = arquivo;
    this.lista = [];
    if (!arquivo || !existsSync(arquivo)) return;
    try {
      this.lista = JSON.parse(readFileSync(arquivo, 'utf8')).map((p) => limparPersonagem(p, p)).filter(Boolean);
    } catch (erro) {
      // Uma vírgula errada no arquivo não pode custar os personagens de todo mundo.
      copyFileSync(arquivo, `${arquivo}.quebrado`);
      console.error(`Não consegui ler ${arquivo}. Guardei uma cópia em ${arquivo}.quebrado.`, erro.message);
    }
  }

  achar(nome) {
    const procurado = limparNome(nome).toLowerCase();
    return this.lista.find((p) => p.nome.toLowerCase() === procurado);
  }

  // `antes` é o nome do personagem que tá sendo editado, se não for um novo.
  salvar(dados, antes) {
    const velho = antes ? this.achar(antes) : null;
    const novo = limparPersonagem(dados, velho);
    if (!novo) return { erro: 'Escreve o nome do personagem.' };
    const igual = this.achar(novo.nome);
    if (igual && igual !== velho) return { erro: `Já tem ${igual.nome} na galera. Usa outro nome ou escolhe esse na lista.` };
    if (velho) this.lista[this.lista.indexOf(velho)] = novo;
    else if (this.lista.length >= MAX_GALERA) return { erro: `Já tem ${MAX_GALERA} personagens. Apaga um antes.` };
    else this.lista.push(novo);
    this.gravar();
    return { personagem: novo };
  }

  // Devolve o personagem já atualizado, ou null se ele não tá mais na lista.
  mudar(nome, novidade, gravar = true) {
    const velho = this.achar(nome);
    if (!velho) return null;
    const novo = { ...velho, ...novidade };
    this.lista[this.lista.indexOf(velho)] = novo;
    if (gravar) this.gravar();
    return novo;
  }

  abrirCaixa(nome, qual) {
    const caixa = CAIXAS.find((c) => c.id === qual);
    const p = this.achar(nome);
    if (!caixa || !p) return { erro: 'Salva teu personagem antes de abrir caixa.' };
    if (p.moedas < caixa.preco) return { erro: `Faltam ${caixa.preco - p.moedas} moedas. Joga mais uma!` };
    let dado = randomInt(100);
    const nivel = caixa.chances.findIndex((chance) => (dado -= chance) < 0);
    const opcoes = PREMIOS.filter((x) => x.raridade === nivel);
    const premio = opcoes[randomInt(opcoes.length)];
    const repetido = p.itens.includes(premio.id);
    const personagem = this.mudar(nome, {
      moedas: p.moedas - caixa.preco + (repetido ? TROCO[nivel] : 0),
      itens: repetido ? p.itens : [...p.itens, premio.id],
    });
    return { premio, repetido, troco: repetido ? TROCO[nivel] : 0, personagem };
  }

  apagar(nome) {
    const alvo = this.achar(nome);
    if (!alvo) return;
    this.lista = this.lista.filter((p) => p !== alvo);
    this.gravar();
  }

  gravar() {
    if (!this.arquivo) return;
    try {
      const rascunho = `${this.arquivo}.novo`;
      writeFileSync(rascunho, `[\n${this.lista.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n]\n`);
      renameSync(rascunho, this.arquivo);
    } catch (erro) {
      console.error('Não consegui gravar os personagens:', erro.message);
    }
  }
}
