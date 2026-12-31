package pt.rui.painelapainel;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import org.json.JSONObject;

/** Base de dados da aplicação: um registo por projeto. */
class Base extends SQLiteOpenHelper {
    Base(Context c) { super(c, "painel.db", null, 1); }

    @Override public void onCreate(SQLiteDatabase d) {
        d.execSQL("CREATE TABLE projetos (id TEXT PRIMARY KEY, nome TEXT NOT NULL, dados TEXT NOT NULL, alterado INTEGER NOT NULL)");
        d.execSQL("CREATE TABLE ajustes (chave TEXT PRIMARY KEY, valor TEXT)");
    }
    @Override public void onUpgrade(SQLiteDatabase d, int de, int para) { }

    synchronized void guarda(String id, String nome, String dados) {
        SQLiteDatabase d = getWritableDatabase();
        d.beginTransaction();
        try {
            ContentValues v = new ContentValues();
            v.put("id", id); v.put("nome", nome); v.put("dados", dados); v.put("alterado", System.currentTimeMillis());
            d.insertWithOnConflict("projetos", null, v, SQLiteDatabase.CONFLICT_REPLACE);
            ajuste("atual", id);
            d.setTransactionSuccessful();
        } finally { d.endTransaction(); }
    }

    synchronized void apaga(String id) { getWritableDatabase().delete("projetos", "id=?", new String[]{id}); }

    synchronized void ajuste(String chave, String valor) {
        ContentValues v = new ContentValues(); v.put("chave", chave); v.put("valor", valor);
        getWritableDatabase().insertWithOnConflict("ajustes", null, v, SQLiteDatabase.CONFLICT_REPLACE);
    }
    synchronized String ajuste(String chave) {
        try (Cursor c = getReadableDatabase().rawQuery("SELECT valor FROM ajustes WHERE chave=?", new String[]{chave})) { return c.moveToFirst() ? c.getString(0) : null; }
    }

    /** Tudo num só texto. Lê aos bocados, porque o Android não deixa ler registos muito grandes de uma vez. */
    synchronized String tudo(boolean copia) {
        final int B = 400000;
        SQLiteDatabase d = getReadableDatabase();
        String atual = ajuste("atual");
        StringBuilder s = new StringBuilder("{");
        if (copia) s.append("\"tipo\":\"painel-a-painel-tudo\",");
        s.append("\"atual\":").append(atual == null ? "null" : JSONObject.quote(atual)).append(",\"projetos\":{");
        boolean primeiro = true;
        try (Cursor c = d.rawQuery("SELECT id, length(dados) FROM projetos ORDER BY alterado", null)) {
            while (c.moveToNext()) {
                String id = c.getString(0); int n = c.getInt(1);
                if (!primeiro) s.append(','); primeiro = false;
                s.append(JSONObject.quote(id)).append(':');
                for (int i = 1; i <= n; i += B)
                    try (Cursor q = d.rawQuery("SELECT substr(dados," + i + "," + B + ") FROM projetos WHERE id=?", new String[]{id})) { if (q.moveToFirst()) s.append(q.getString(0)); }
            }
        }
        return s.append("}}").toString();
    }
    synchronized int quantos() {
        try (Cursor c = getReadableDatabase().rawQuery("SELECT count(*) FROM projetos", null)) { return c.moveToFirst() ? c.getInt(0) : 0; }
    }
}
