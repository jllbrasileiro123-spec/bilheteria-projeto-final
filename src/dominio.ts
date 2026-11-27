// Domínio: paradigma orientado a objetos. Erros de negócio e a classe Evento.
import type { EventoInfo } from "./tipos.ts";

// ---------------------------------------------------------------- Erros
// Cada erro sabe o próprio status HTTP: o servidor só pergunta `erro.status`,
// sem precisar de um if para cada tipo (polimorfismo).
export abstract class ErroDeNegocio extends Error {
  readonly status: number;

  constructor(mensagem: string, status: number) {
    super(mensagem);
    this.name = new.target.name;
    this.status = status;
  }
}

export class DadosInvalidosErro extends ErroDeNegocio {
  constructor(mensagem: string) {
    super(mensagem, 400);
  }
}

export class NaoEncontradoErro extends ErroDeNegocio {
  constructor(mensagem: string) {
    super(mensagem, 404);
  }
}

export class PoltronaOcupadaErro extends ErroDeNegocio {
  constructor(mensagem: string) {
    super(mensagem, 409);
  }
}

export class PagamentoErro extends ErroDeNegocio {
  constructor(mensagem: string) {
    super(mensagem, 502);
  }
}

// ---------------------------------------------------------------- Evento
export class Evento {
  readonly id: number;
  readonly nome: string;
  readonly preco: number;
  readonly capacidade: number;
  // Campo privado (#): ninguém de fora da classe lê nem altera as poltronas vendidas.
  #vendidas: number[] = [];

  constructor(id: number, nome: string, preco: number, capacidade: number) {
    this.id = id;
    this.nome = nome;
    this.preco = preco;
    this.capacidade = capacidade;
  }

  // Só getter, sem setter: `evento.disponivel = 999` não muda nada.
  get disponivel(): number {
    return this.capacidade - this.#vendidas.length;
  }

  #existe(poltrona: number): boolean {
    return Number.isInteger(poltrona) && poltrona >= 1 && poltrona <= this.capacidade;
  }

  // Tudo ou nada: confere TODAS as poltronas primeiro e só depois marca.
  // Se qualquer uma der erro, nenhuma é marcada.
  reservar(poltronas: number[]): void {
    if (!Array.isArray(poltronas) || poltronas.length === 0) {
      throw new DadosInvalidosErro("nenhuma poltrona informada");
    }
    for (const poltrona of poltronas) {
      if (!this.#existe(poltrona)) {
        throw new DadosInvalidosErro(`poltrona ${poltrona} não existe neste evento`);
      }
    }
    if (new Set(poltronas).size !== poltronas.length) {
      throw new DadosInvalidosErro("a mesma poltrona aparece mais de uma vez no pedido");
    }
    const ocupada = poltronas.find((p) => this.#vendidas.includes(p));
    if (ocupada !== undefined) {
      throw new PoltronaOcupadaErro(`poltrona ${ocupada} já foi vendida`);
    }
    // Daqui para baixo nada pode falhar: marca todas.
    this.#vendidas.push(...poltronas);
  }

  // Devolve as poltronas para a venda (também tudo ou nada).
  liberar(poltronas: number[]): void {
    const naoVendida = poltronas.find((p) => !this.#vendidas.includes(p));
    if (naoVendida !== undefined) {
      throw new DadosInvalidosErro(`poltrona ${naoVendida} não estava vendida`);
    }
    this.#vendidas = this.#vendidas.filter((p) => !poltronas.includes(p));
  }

  info(): EventoInfo {
    return {
      id: this.id,
      nome: this.nome,
      preco: this.preco,
      capacidade: this.capacidade,
      disponivel: this.disponivel,
    };
  }
}
