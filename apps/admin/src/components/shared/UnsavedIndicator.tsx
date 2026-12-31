/** Toujours présent : le lecteur d'écran annonce le texte quand il apparaît. */
export function UnsavedIndicator({ visible }: { readonly visible: boolean }) {
  return (
    <p
      role="status"
      className={
        visible
          ? "flex w-full items-center justify-center gap-2 text-sm font-medium text-[#5c4300] lg:mr-auto lg:w-auto"
          : "sr-only"
      }
    >
      {visible && (
        <>
          <span aria-hidden className="size-2 rounded-full bg-[#ad7500]" />
          Modifications non enregistrées
        </>
      )}
    </p>
  );
}
