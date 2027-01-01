import pytest

PREGUNTA = {
    "pregunta": "¿De qué se alimenta?",
    "opciones": ["Carroña", "Néctar"],
    "correcta": 0,
    "explicacion": "Limpia el páramo.",
}


@pytest.fixture
def recorrido(ana, publicada):
    paradas = [{"especie_id": publicada["id"], **PREGUNTA}]
    datos = {"nombre": "Aves del páramo", "publicado": True, "paradas": paradas}
    return ana("POST", "/recorridos", 201, json=datos)


def cuerpo(recorrido, **cambios):
    campos = ("nombre", "descripcion", "publicado", "paradas")
    return {c: recorrido[c] for c in campos} | cambios


def test_visitante_sigue_un_recorrido(ana, visitante, publicada, recorrido):
    (resumen,) = visitante("GET", "/publico/recorridos")
    assert (resumen["nombre"], resumen["paradas"]) == ("Aves del páramo", 1)
    assert resumen["imagen"].endswith("uno.jpg")
    ruta = f"/publico/recorridos/{resumen['codigo']}"
    (parada,) = visitante("GET", ruta)["paradas"]
    assert parada["codigo"] == publicada["codigo"]
    assert parada["opciones"] == ["Carroña", "Néctar"]
    for termino in (False, False, True):
        visitante("POST", f"{ruta}/eventos", 204, json={"termino": termino})
    assert ana("GET", "/estadisticas")["recorridos"] == [
        {"nombre": "Aves del páramo", "empezaron": 2, "terminaron": 1}
    ]


def test_ficha_no_publicada_sale_del_recorrido(ana, visitante, publicada, recorrido):
    ana("POST", f"/fichas/{publicada['id']}/versiones/1/privada")
    assert visitante("GET", "/publico/recorridos") == []
    visitante("GET", f"/publico/recorridos/{recorrido['codigo']}", 404)
    assert ana("GET", f"/recorridos/{recorrido['id']}")["paradas"][0]["visible"] is False


def test_editar_y_auditar(ana, visitante, recorrido):
    ruta = f"/recorridos/{recorrido['id']}"
    ana("PUT", ruta, json=cuerpo(recorrido))
    assert ana("GET", "/auditoria")["registros"][0]["accion"] == "crear"
    parada = recorrido["paradas"][0] | {"pregunta": ""}
    nuevo = ana("PUT", ruta, json=cuerpo(recorrido, publicado=False, paradas=[parada]))
    assert (nuevo["paradas"][0]["opciones"], nuevo["paradas"][0]["correcta"]) == ([], None)
    cambios = {r["campo"]: r for r in ana("GET", "/auditoria")["registros"][:2]}
    assert "¿De qué se alimenta? ([Carroña] / Néctar)" in cambios["paradas"]["valor_anterior"]
    assert cambios["paradas"]["valor_nuevo"] == "1. Cóndor de los Andes"
    assert cambios["publicado"]["valor_nuevo"] == "False"
    visitante("GET", f"/publico/recorridos/{recorrido['codigo']}", 404)
    visitante(
        "POST", f"/publico/recorridos/{recorrido['codigo']}/eventos", 404, json={"termino": True}
    )


def test_reglas(cuentas, recorrido):
    ana, ruta = cuentas["ana"], f"/recorridos/{recorrido['id']}"
    parada = recorrido["paradas"][0]
    ana("PUT", ruta, 409, json=cuerpo(recorrido, paradas=[]))
    ana("PUT", ruta, 409, json=cuerpo(recorrido, paradas=[parada, parada]))
    ana("PUT", ruta, 422, json=cuerpo(recorrido, paradas=[parada | {"correcta": 5}]))
    ana("PUT", ruta, 422, json=cuerpo(recorrido, paradas=[parada | {"opciones": ["una"]}]))
    cuentas["sara"]("GET", "/recorridos", 403)
    ana("DELETE", ruta, 204)
    ana("GET", ruta, 404)
