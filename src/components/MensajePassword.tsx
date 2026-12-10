/**
 * Aviso de coincidencia entre la contraseña y su confirmación.
 * Se usa en todos los formularios para que el texto y el estilo sean iguales.
 */
export default function MensajePassword({
  visible,
  coincide,
}: {
  visible: boolean;
  coincide: boolean;
}) {
  if (!visible) return null;

  return (
    <p
      className={coincide ? 'pwd-match' : 'pwd-nomatch'}
      style={{ fontSize: 12, marginTop: 5, textAlign: 'left' }}
    >
      {coincide ? '✓ Coinciden' : 'Las contraseñas no coinciden.'}
    </p>
  );
}
