import { Tournament } from "../_lib/types";

const clean = (s?: string | null) => (s ?? "").trim();

export default async function ContactSection({ t }: { t: Tournament }) {
  const venue = clean(t.venue);
  const mapUrl = clean(t.map_embed_url);
  const venueInfo = clean(t.venue_info);
  const parking = clean(t.parking_info);
  const entrance = clean(t.entrance_info);
  const emergency = clean(t.emergency_info);

  const coordName = clean(t.coordinator_name);
  const coordEmail = clean(t.coordinator_email);
  const coordPhone = clean(t.coordinator_phone);

  const hasAnyLeft =
    !!mapUrl ||
    !!venueInfo ||
    !!parking ||
    !!entrance ||
    !!emergency;

  const hasAnyRight = !!coordName || !!coordEmail || !!coordPhone;

  if (!hasAnyLeft && !hasAnyRight) {
    return (
      <div className="bg-white rounded-2xl ring-1 ring-gray-200 p-5 text-gray-600">
        İletişim bilgisi bulunamadı.
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-[minmax(0,1fr)_340px] gap-6">
      {/* SOL SÜTUN */}
      <section className="space-y-6">
        {/* Harita */}
        {mapUrl && (
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 overflow-hidden">
            <div className="aspect-[4/3] md:aspect-[3/2]">
              <iframe
                className="w-full h-full"
                src={mapUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                style={{ border: 0 }}
              />
            </div>
          </div>
        )}

        {/* Tesis Bilgileri */}
        {(venueInfo || parking || entrance || emergency) && (
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
            <h3 className="font-semibold mb-3">Tesis Bilgileri</h3>

            {venue && (
              <p className="text-sm text-gray-700 mb-2">
                <span className="font-medium">Tesis: </span>
                {venue}
              </p>
            )}

            {venueInfo && (
              <div className="text-sm text-gray-700 mb-4 whitespace-pre-line">
                {venueInfo}
              </div>
            )}

            <ul className="text-sm text-gray-700 grid gap-2">
              {parking && (
                <li>
                  <span className="font-medium">Otopark: </span>
                  {parking}
                </li>
              )}
              {entrance && (
                <li>
                  <span className="font-medium">Giriş: </span>
                  {entrance}
                </li>
              )}
              {emergency && (
                <li>
                  <span className="font-medium">Acil Durum: </span>
                  {emergency}
                </li>
              )}
            </ul>
          </div>
        )}
      </section>

      {/* SAĞ SÜTUN */}
      <aside className="space-y-6">
        {hasAnyRight && (
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
            <h3 className="font-semibold mb-3">İletişim</h3>

            <dl className="text-sm text-gray-700 grid gap-2">
              {coordName && (
                <div>
                  <dt className="font-medium">Koordinatör</dt>
                  <dd>{coordName}</dd>
                </div>
              )}
              {coordEmail && (
                <div>
                  <dt className="font-medium">E-Posta</dt>
                  <dd>
                    <a
                      className="text-blue-600 hover:underline"
                      href={`mailto:${coordEmail}`}
                    >
                      {coordEmail}
                    </a>
                  </dd>
                </div>
              )}
              {coordPhone && (
                <div>
                  <dt className="font-medium">Telefon</dt>
                  <dd>
                    <a
                      className="text-blue-600 hover:underline"
                      href={`tel:${coordPhone.replace(/\s+/g, "")}`}
                    >
                      {coordPhone}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}

        {/* Kısa turnuva kartı */}
        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-5">
          <div className="text-xs text-gray-500 mb-1">Turnuva</div>
          <div className="font-medium">
            {t.name}
          </div>
          <a
            href={`/turnuvalar/${t.slug ?? t.id}`}
            className="mt-3 inline-flex items-center h-9 rounded-md border px-3 hover:bg-gray-50"
          >
            Turnuva sayfasına dön
          </a>
        </div>
      </aside>
    </div>
  );
}
