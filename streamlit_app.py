import os
import urllib.parse
import streamlit as st
import streamlit.components.v1 as components

st.set_page_config(
    page_title="FacturaYa DGII · Facturación Electrónica RD",
    page_icon="🧾",
    layout="wide",
)

DEFAULT_APP_URL = os.environ.get(
    "FACTURAYA_APP_URL",
    "https://ais-pre-riwk5tksa72khef6buqpdb-182188652662.us-west2.run.app",
)

st.sidebar.title("FacturaYa DGII")
st.sidebar.markdown(
    """
**Facturador Gratuito DGII (RD)**  
Activación Full 100/100: **RD$15,000.00**

**Contacto y Validación:**  
Lic. Pedro Baldera  
Correo: `licpedrobalderlicpedeoa@gmail.com`  
Teléfono: `+1 (829) 771-7390`
"""
)

app_url = st.sidebar.text_input(
    "URL del servicio web (Render / AI Studio / Local)",
    value=DEFAULT_APP_URL,
).strip()

st.title("FacturaYa DGII — Portal Operativo y Publicidad Social")
st.caption(
    "Guía IA gratuita, carga de evidencias (Cédula y Registro Mercantil), nombramiento 100/100, pago RD$15,000, publicidad automática y emisión e-CF."
)

if app_url.startswith("http://") or app_url.startswith("https://"):
    promo_text = (
        "Afíliate al Facturador Gratuito DGII paso a paso con IA gratuita, "
        "nombra tu representante Full 100/100 y emite tu primera e-CF hoy (Activación RD$15,000). "
        f"Regístrate aquí: {app_url}"
    )
    wa_link = f"https://wa.me/?text={urllib.parse.quote(promo_text)}"
    fb_link = f"https://www.facebook.com/sharer/sharer.php?u={urllib.parse.quote(app_url)}"
    li_link = f"https://www.linkedin.com/sharing/share-offsite/?url={urllib.parse.quote(app_url)}"
    x_link = f"https://twitter.com/intent/tweet?text={urllib.parse.quote(promo_text)}"

    col1, col2, col3, col4, col5 = st.columns(5)
    col1.link_button("Abrir App Full", app_url)
    col2.link_button("Compartir WhatsApp", wa_link)
    col3.link_button("Compartir Facebook", fb_link)
    col4.link_button("Compartir LinkedIn", li_link)
    col5.link_button("Compartir X", x_link)

    components.iframe(app_url, height=860, scrolling=True)
else:
    st.warning("Ingresa una URL válida que comience con http:// o https:// para cargar la aplicación.")
