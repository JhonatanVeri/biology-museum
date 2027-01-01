export type Estado = "borrador" | "publicada" | "privada" | "antigua";
export type Origen = "qr" | "web";
export type Rol = "admin" | "super_admin";

export type Contenido = {
  categoria: string;
  especie_nombre: string;
  nombre_comun: string;
  nombre_cientifico: string;
  medidas: string;
  estado_conservacion: string;
  area_distribucion: string;
  autor: string;
  reino: string;
  filo: string;
  clase: string;
  orden: string;
  familia: string;
  genero: string;
  sala: string;
  vitrina: string;
  numero_catalogo: string;
  fecha_colecta: string;
  lugar_colecta: string;
  colector: string;
  resumen_sencillo: string;
  nombre_comun_en: string;
  resumen_sencillo_en: string;
  area_distribucion_en: string;
};

export type FotoGaleria = { id: string; url: string };

export type Imagen = { orden: number; url: string };

export type FichaPublica = Contenido & {
  codigo: string;
  version: number;
  actualizada_en: string;
  imagenes: Imagen[];
};

export type FichaResumen = Pick<
  FichaPublica,
  | "codigo"
  | "nombre_comun"
  | "nombre_comun_en"
  | "nombre_cientifico"
  | "categoria"
  | "actualizada_en"
  | "imagenes"
>;

export type RecorridoResumen = {
  nombre_en: string;
  descripcion_en: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  paradas: number;
  imagen: string | null;
};

export type ParadaPublica = {
  pregunta_en: string;
  opciones_en: string[];
  explicacion_en: string;
  nombre_comun_en: string;
  sala: string;
  vitrina: string;
  codigo: string;
  nombre_comun: string;
  nombre_cientifico: string;
  imagen: string | null;
  pregunta: string;
  opciones: string[];
  correcta: number | null;
  explicacion: string;
};

export type RecorridoPublico = {
  nombre_en: string;
  descripcion_en: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  paradas: ParadaPublica[];
};

export type Version = Contenido & {
  huella: string;
  numero: number;
  estado: Estado;
  creada_en: string;
  modificada_en: string;
  imagenes: Imagen[];
};

export type FichaAdmin = {
  id: string;
  codigo: string;
  eliminada_en: string | null;
  versiones: Version[];
};

export type EtiquetaQR = {
  codigo: string;
  nombre_comun: string;
  nombre_cientifico: string;
  direccion: string;
  svg: string;
};

export type ResultadoImportacion = {
  listas: number;
  ejemplos: string[];
  problemas: { fila: number; nombre: string; motivo: string }[];
};

export type Pagina<T> = { total: number; fichas: T[] };

export type Pregunta = {
  pregunta_en: string;
  opciones_en: string[];
  explicacion_en: string;
  pregunta: string;
  opciones: string[];
  correcta: number | null;
  explicacion: string;
};

export type ParadaAdmin = Pregunta & {
  especie_id: string;
  nombre_comun: string;
  visible: boolean;
};

export type RecorridoAdmin = {
  nombre_en: string;
  descripcion_en: string;
  huella: string;
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  publicado: boolean;
  direccion: string;
  svg: string;
  paradas: ParadaAdmin[];
};

export type Cuenta = {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol | null;
  activo: boolean;
  creado_en: string;
};

export type SesionUsuario = {
  id: string;
  activa: boolean;
  inicio: string;
  ultima_actividad: string;
  dispositivo: string;
  lugar: string;
};

export type Registro = {
  id: number;
  fecha: string;
  usuario: string;
  entidad: string;
  etiqueta: string;
  accion: string;
  campo: string | null;
  valor_anterior: string | null;
  valor_nuevo: string | null;
};

export type Estadisticas = {
  dias: number;
  qr: number;
  web: number;
  total: number;
  fichas_publicadas: number;
  mas_vistas: {
    codigo: string;
    nombre_comun: string;
    nombre_cientifico: string;
    qr: number;
    web: number;
    total: number;
  }[];
  por_dia: { dia: string; qr: number; web: number }[];
  recorridos: { nombre: string; empezaron: number; terminaron: number }[];
};

export type Servicio = { nombre: string; ok: boolean; detalle: string };
