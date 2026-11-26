// Preço: paradigma funcional. Só funções puras, sem estado e sem mutação.
// Mesma entrada => mesma saída, e nada de fora é alterado.
import type { Ingresso, Pessoa, TipoIngresso } from "./tipos.ts";

const arredondar = (valor: number): number => Math.round(valor * 100) / 100;

// Fábrica: recebe o preço base e devolve uma função que recebe o tipo do ingresso.
export const valorDoIngresso =
  (precoBase: number) =>
  (tipo: TipoIngresso): number =>
    tipo === "meia" ? arredondar(precoBase / 2) : precoBase;

// Fábrica: recebe o percentual e devolve uma função que soma a taxa a um valor.
export const aplicarTaxa =
  (percentual: number) =>
  (valor: number): number =>
    arredondar(valor * (1 + percentual));

const TAXA_DE_SERVICO = 0.1;
const comTaxaDeServico = aplicarTaxa(TAXA_DE_SERVICO);

// Um Ingresso por pessoa, na mesma ordem. Quem decide a meia é a função recebida
// (função de ordem superior), então a regra pode ser trocada sem mexer aqui.
export const montarIngressos = (
  precoBase: number,
  pessoas: readonly Pessoa[],
  temDireitoAMeia: (pessoa: Pessoa) => boolean,
): Ingresso[] => {
  const valor = valorDoIngresso(precoBase);
  return pessoas.map((pessoa): Ingresso => {
    const tipo: TipoIngresso = temDireitoAMeia(pessoa) ? "meia" : "inteira";
    return { nome: pessoa.nome, poltrona: pessoa.poltrona, tipo, valor: valor(tipo) };
  });
};

// Soma os valores com reduce e aplica a taxa de 10%.
export const calcularTotal = (ingressos: readonly Ingresso[]): number =>
  comTaxaDeServico(ingressos.reduce((soma, ingresso) => soma + ingresso.valor, 0));
