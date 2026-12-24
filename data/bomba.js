export const SILABAS = `ca co cu ra ro ri ma mo mi pa po pe ta to te ba bo bi la lo li na no ni
sa so se da do di fa fo fi ga go gu va vo vi ja za cha lha nha tra pre pro gra bra cla tro que
men ção ver par car mar por ter cor sol per con des lar cam ban ven tir ral`
  .split(/\s+/).map((s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
