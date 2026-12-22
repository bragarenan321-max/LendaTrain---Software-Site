// Prescrição avançada: tipos, rótulos e validações compartilhados pelo painel e pela área do aluno.
// As mesmas regras são conferidas de novo no banco (salvar_treino), aqui servem para avisar na hora.

export type TipoExercicio = "forca" | "isometrico" | "cardio";
export type TipoSerie = "valida" | "aquecimento" | "preparatoria" | "adicional";
export type Tecnica = "dropset" | "myoreps";
export type Motivo = "indisponivel" | "ocupado" | "quebrado";

export const TIPOS_EXERCICIO: { valor: TipoExercicio; rotulo: string; dica: string }[] = [
  { valor: "forca", rotulo: "Repetições", dica: "Séries com carga e repetições" },
  { valor: "isometrico", rotulo: "Isométrico", dica: "Séries por tempo (segundos)" },
  { valor: "cardio", rotulo: "Cardio", dica: "Esteira, bicicleta, HIIT" },
];

export const TIPOS_SERIE: { valor: TipoSerie; rotulo: string; curto: string }[] = [
  { valor: "valida", rotulo: "Válida", curto: "Válida" },
  { valor: "aquecimento", rotulo: "Aquecimento", curto: "Aquec." },
  { valor: "preparatoria", rotulo: "Preparatória", curto: "Prep." },
  { valor: "adicional", rotulo: "Adicional / técnica extra", curto: "Extra" },
];
export const rotuloTipoSerie = (t: string | null | undefined) => TIPOS_SERIE.find((x) => x.valor === t)?.rotulo ?? "Válida";

export const MOTIVOS: { valor: Motivo; rotulo: string; pergunta: string }[] = [
  { valor: "ocupado", rotulo: "Ocupado", pergunta: "O equipamento está ocupado" },
  { valor: "quebrado", rotulo: "Quebrado", pergunta: "O equipamento está quebrado" },
  { valor: "indisponivel", rotulo: "Indisponível", pergunta: "A academia não tem o equipamento" },
];
export const rotuloMotivo = (m: string | null | undefined) => MOTIVOS.find((x) => x.valor === m)?.rotulo ?? "";

/** Modalidades de cardio. Para criar outra, basta incluir aqui (o banco aceita qualquer nome curto). */
export const MODALIDADES_CARDIO: { valor: string; rotulo: string; temInclinacao: boolean }[] = [
  { valor: "esteira", rotulo: "Esteira", temInclinacao: true },
  { valor: "bicicleta", rotulo: "Bicicleta ergométrica", temInclinacao: false },
];
export const rotuloModalidade = (m: string | null | undefined) => MODALIDADES_CARDIO.find((x) => x.valor === m)?.rotulo ?? m ?? "Cardio";

export type Intervalo = { nome: string; duracao_seg: number; intensidade?: string; velocidade?: string; inclinacao?: string };
export type Cardio = {
  modalidade: string;
  modo: "continuo" | "intervalado";
  duracao_min?: number | null;
  distancia_km?: number | null;
  velocidade?: string;
  inclinacao?: string;
  intensidade?: string;
  fc?: string;
  intervalos?: Intervalo[];
  rodadas?: number;
  observacoes?: string;
};

export type EtapaDrop = { reducao_pct?: number | null; carga?: number | null; repeticoes?: string };
export type ConfigDropset = { etapas: EtapaDrop[]; descanso_seg?: number | null; orientacao?: string };
export type ConfigMyo = { ativacao_reps: string; descanso_seg: number; bloco_reps: string; blocos: number; criterio?: string };
export type ConfigTecnica = ConfigDropset | ConfigMyo;

export type SeriePrescrita = {
  id: string;
  nome: string;
  identificacao: string;
  repeticoes: string;
  observacoes: string;
  tipo: TipoSerie;
  descanso_seg: number | null;
  tempo_seg: number | null;
  /** Orientação do profissional (só em série válida; vazia = o aluno não vê nada). */
  carga_orientada: number | null;
  reps_orientadas: number | null;
  tecnica: Tecnica | null;
  tecnica_config: ConfigTecnica | null;
};

export type SubstitutoPrescrito = { exercicio_id: string; motivos: Motivo[]; orientacao: string };

export type ItemPrescrito = {
  id: string;
  exercicio_id: string;
  tipo: TipoExercicio;
  repeticoes: string;
  instrucoes: string;
  observacoes: string;
  descanso_seg: number | null;
  imagem_path: string | null;
  video_path: string | null;
  video_url: string | null;
  cardio: Cardio | null;
  grupo_id: string | null;
  substitutos: SubstitutoPrescrito[];
  series: SeriePrescrita[];
};

export type GrupoPrescrito = { id: string; tipo: "biset"; intervalo_seg: number; descanso_seg: number | null };

export const cardioPadrao = (): Cardio => ({ modalidade: "esteira", modo: "continuo", duracao_min: 20, intensidade: "Moderada" });
export const dropsetPadrao = (): ConfigDropset => ({ etapas: [{ reducao_pct: 20, repeticoes: "" }, { reducao_pct: 20, repeticoes: "" }], descanso_seg: 0, orientacao: "" });
export const myoPadrao = (): ConfigMyo => ({ ativacao_reps: "12-15", descanso_seg: 5, bloco_reps: "3-5", blocos: 4, criterio: "Encerrar quando não completar as repetições do bloco" });

/** Tempo legível: 90 → "1:30", 45 → "45 s", 120 → "2 min". */
export function textoTempo(seg: number | null | undefined): string {
  if (seg === null || seg === undefined) return "";
  if (seg < 60) return `${seg} s`;
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return s ? `${m}:${String(s).padStart(2, "0")}` : `${m} min`;
}

/** Relógio mm:ss (ou h:mm:ss). */
export function relogio(seg: number): string {
  const t = Math.max(0, Math.round(seg));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Descanso efetivo da série: o da série ou o padrão do exercício. */
export const descansoDaSerie = (serie: { descanso_seg: number | null }, exercicio: { descanso_seg: number | null }) =>
  serie.descanso_seg ?? exercicio.descanso_seg ?? null;

/** Duração total de um protocolo intervalado, em segundos. */
export const duracaoProtocolo = (c: Cardio) =>
  (c.intervalos ?? []).reduce((n, i) => n + (Number(i.duracao_seg) || 0), 0) * (c.rodadas ?? 1);

/** Descrição curta da técnica para listas e relatórios. */
export function resumoTecnica(tecnica: string | null | undefined, c: unknown): string {
  if (tecnica === "dropset") {
    const d = c as ConfigDropset;
    const etapas = (d?.etapas ?? []).map((e) => (e.carga ? `${String(e.carga).replace(".", ",")} kg` : `-${e.reducao_pct}%`) + (e.repeticoes ? ` × ${e.repeticoes}` : ""));
    return `Dropset: ${etapas.join(" → ")}${d?.descanso_seg ? ` · ${d.descanso_seg} s entre etapas` : " · sem descanso entre etapas"}`;
  }
  if (tecnica === "myoreps") {
    const m = c as ConfigMyo;
    return `Myo-reps: ativação ${m?.ativacao_reps} reps + ${m?.blocos} blocos de ${m?.bloco_reps} reps · ${m?.descanso_seg} s de pausa`;
  }
  return "";
}

/** Mensagens para os erros de regra do banco. */
export const MENSAGENS_REGRAS: [string, string][] = [
  ["biset_cardio", "Cardio não pode fazer parte de um bi-set."],
  ["biset_invalido", "Cada bi-set precisa de exatamente 2 exercícios, um logo depois do outro."],
  ["cardio_invalido", "Confira o cardio: informe modalidade, duração ou distância (contínuo) ou os intervalos e o número de repetições (intervalado)."],
  ["isometrico_sem_tempo", "No exercício isométrico, informe o tempo (segundos) de todas as séries."],
  ["tecnica_isometrico", "Dropset e myo-reps não se aplicam a exercício isométrico."],
  ["tecnica_invalida", "Confira a configuração do dropset ou do myo-reps."],
  ["series_planejadas_tecnica", "Confira a configuração do dropset ou do myo-reps."],
  ["substituto_igual", "Um exercício não pode ser substituto dele mesmo."],
  ["treino_substitutos_treino_exercicio_id_exercicio_id_key", "O mesmo substituto foi adicionado duas vezes no mesmo exercício."],
];

const num = (v: unknown) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));

/** Confere a prescrição antes de enviar. Devolve a primeira inconsistência encontrada (ou null). */
export function validarTreino(itens: ItemPrescrito[], grupos: GrupoPrescrito[]): string | null {
  for (const [n, it] of itens.entries()) {
    const nome = `Exercício ${n + 1}`;
    if (it.tipo === "cardio") {
      const c = it.cardio;
      if (!c || !c.modalidade) return `${nome}: escolha a modalidade do cardio.`;
      if (c.modo === "continuo" && !num(c.duracao_min) && !num(c.distancia_km)) return `${nome}: informe a duração ou a distância do cardio.`;
      if (c.modo === "intervalado") {
        if (!c.intervalos?.length) return `${nome}: adicione pelo menos uma etapa ao protocolo intervalado.`;
        if (c.intervalos.some((i) => !i.nome.trim() || !(Number(i.duracao_seg) >= 5))) return `${nome}: cada etapa do protocolo precisa de nome e duração (mínimo 5 s).`;
        if (!(Number(c.rodadas) >= 1 && Number(c.rodadas) <= 50)) return `${nome}: informe quantas vezes o protocolo se repete (1 a 50).`;
      }
      if (it.grupo_id) return `${nome}: cardio não pode fazer parte de um bi-set.`;
      continue;
    }
    if (!it.series.length) return `${nome}: adicione pelo menos uma série.`;
    for (const s of it.series) {
      if (it.tipo === "isometrico" && !(Number(s.tempo_seg) >= 1)) return `${nome}: informe o tempo (segundos) de todas as séries isométricas.`;
      if (s.tipo === "valida") {
        if (num(s.carga_orientada) && (Number(s.carga_orientada) < 0 || Number(s.carga_orientada) > 2000)) return `${nome}: a carga orientada deve ficar entre 0 e 2000 kg.`;
        if (num(s.reps_orientadas) && !(Number.isInteger(Number(s.reps_orientadas)) && Number(s.reps_orientadas) >= 1 && Number(s.reps_orientadas) <= 1000))
          return `${nome}: as repetições orientadas devem ser um número inteiro entre 1 e 1000.`;
      }
      if (s.tecnica && it.tipo !== "forca") return `${nome}: dropset e myo-reps só se aplicam a exercícios por repetições.`;
      if (s.tecnica === "dropset") {
        const d = s.tecnica_config as ConfigDropset;
        if (!d?.etapas?.length) return `${nome}: o dropset precisa de pelo menos uma redução.`;
        if (d.etapas.some((e) => !num(e.reducao_pct) && !num(e.carga))) return `${nome}: cada redução do dropset precisa de % ou de carga.`;
        if (d.etapas.some((e) => num(e.reducao_pct) && (Number(e.reducao_pct) < 1 || Number(e.reducao_pct) > 90))) return `${nome}: a redução do dropset deve ficar entre 1% e 90%.`;
      }
      if (s.tecnica === "myoreps") {
        const m = s.tecnica_config as ConfigMyo;
        if (!m?.ativacao_reps?.trim() || !m.bloco_reps?.trim()) return `${nome}: informe as repetições da ativação e dos blocos do myo-reps.`;
        if (!(m.blocos >= 1 && m.blocos <= 10)) return `${nome}: o myo-reps deve ter de 1 a 10 blocos.`;
        if (!(m.descanso_seg >= 3 && m.descanso_seg <= 120)) return `${nome}: a pausa do myo-reps deve ficar entre 3 e 120 s.`;
      }
    }
    if (it.substitutos.some((s) => s.exercicio_id === it.exercicio_id)) return `${nome}: um exercício não pode ser substituto dele mesmo.`;
    if (it.substitutos.some((s) => !s.exercicio_id)) return `${nome}: escolha o exercício de cada substituição.`;
    if (new Set(it.substitutos.map((s) => s.exercicio_id)).size !== it.substitutos.length) return `${nome}: há um substituto repetido.`;
    if (it.substitutos.some((s) => !s.motivos.length)) return `${nome}: marque ao menos um motivo em cada substituição.`;
  }
  for (const g of grupos) {
    const pos = itens.flatMap((it, i) => (it.grupo_id === g.id ? [i] : []));
    if (pos.length !== 2 || pos[1] - pos[0] !== 1) return "Cada bi-set precisa de exatamente 2 exercícios, um logo depois do outro.";
  }
  return null;
}

/** Sugestões para a biblioteca (texto livre: o profissional pode usar outros nomes). */
export const GRUPOS_MUSCULARES = ["Peitoral", "Costas", "Ombros", "Bíceps", "Tríceps", "Antebraço", "Quadríceps", "Posteriores de coxa", "Glúteos", "Adutores", "Abdutores", "Panturrilha", "Abdômen", "Lombar", "Corpo inteiro", "Cardiorrespiratório"];
export const PADROES_MOVIMENTO = ["Agachar", "Avanço", "Dobrar o quadril", "Empurrar horizontal", "Empurrar vertical", "Puxar horizontal", "Puxar vertical", "Flexão de cotovelo", "Extensão de cotovelo", "Extensão de joelho", "Flexão de joelho", "Isolado", "Estabilização (core)", "Locomoção"];
