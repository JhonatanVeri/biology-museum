from tests.conftest import FICHA


def test_etiquetas_solo_de_fichas_publicadas(cuentas, publicada):
    ana = cuentas["ana"]
    ana("POST", "/fichas", 201, json=FICHA)
    (etiqueta,) = ana("GET", "/fichas/etiquetas")
    assert etiqueta["codigo"] == publicada["codigo"]
    assert etiqueta["direccion"] == f"http://localhost:3000/fichas/{publicada['codigo']}?o=qr"
    assert etiqueta["svg"].startswith("<svg")
    assert ana("GET", "/fichas/etiquetas?codigo=OTRO") == []
    cuentas["sara"]("GET", "/fichas/etiquetas", 403)
    ana("DELETE", f"/fichas/{publicada['id']}", 204)
    assert ana("GET", "/fichas/etiquetas") == []
