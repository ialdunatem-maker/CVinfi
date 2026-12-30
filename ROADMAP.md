# Próximo entregable

CVinfi en la nube con acceso privado. La primera versión debe permitir iniciar sesión desde el computador y el celular, abrir el mismo perfil e historial, generar con la IA existente y descargar el CV desde ambos equipos con el computador apagado.

1. Habilitar acceso privado y persistencia por cuenta para el perfil, el borrador, las postulaciones y sus CV. Comprobar que otras cuentas y las visitas sin sesión quedan fuera.
2. Adaptar el servidor de Astra y Sol, que hoy depende de Windows, a la plataforma elegida. Conservar la autorización por consulta, la trazabilidad y el registro del costo.
3. Verificar la recuperación de la base y el recorrido en ambos dispositivos. El despliegue privado, la creación de recursos remotos y la migración de datos vigentes requieren autorización.

Para la primera versión personal, la opción recomendada es Cloudflare Workers con Access y D1. El repositorio ya utiliza Workers y D1 incluye recuperación de siete días en el plan gratuito. La alternativa Vercel con Supabase ofrece autenticación y Postgres, con respaldo diario administrado disponible desde Supabase Pro. La plataforma queda por confirmar antes de crear recursos remotos.

La ampliación de la matriz, los cambios de redacción, la paginación y las estadísticas quedan después del primer acceso privado en la nube.
