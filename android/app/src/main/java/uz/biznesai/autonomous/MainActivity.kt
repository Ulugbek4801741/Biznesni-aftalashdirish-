package uz.biznesai.autonomous

import android.content.Context
import android.os.Bundle
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Query
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private const val BASE_URL = "https://biznes-ai.onrender.com/"

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        TokenStore.init(applicationContext)
        setContent { MaterialTheme { AutonomousScreen() } }
    }
}

private object TokenStore {
    private const val alias = "biznes_ai_session_key"
    private var context: Context? = null
    fun init(ctx: Context) { context = ctx.applicationContext }
    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        return generator.generateKey()
    }
    fun save(token: String) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val encrypted = cipher.doFinal(token.toByteArray(Charsets.UTF_8))
        context!!.getSharedPreferences("secure_session", Context.MODE_PRIVATE).edit()
            .putString("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            .putString("token", Base64.encodeToString(encrypted, Base64.NO_WRAP)).apply()
    }
    fun read(): String? = try {
        val prefs = context!!.getSharedPreferences("secure_session", Context.MODE_PRIVATE)
        val iv = Base64.decode(prefs.getString("iv", null), Base64.NO_WRAP)
        val data = Base64.decode(prefs.getString("token", null), Base64.NO_WRAP)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
        String(cipher.doFinal(data), Charsets.UTF_8)
    } catch (_: Exception) { null }
    fun clear() {
        context?.getSharedPreferences("secure_session", Context.MODE_PRIVATE)?.edit()?.clear()?.apply()
    }
}

data class LoginRequest(val email: String, val password: String)
data class AuthResponse(val ok: Boolean, val accessToken: String?, val error: String?)
data class Business(val id: String, val name: String, val role: String)
data class MeResponse(val ok: Boolean, val businesses: List<Business> = emptyList(), val error: String?)
data class EngineMetrics(val total: Int = 0, val last24h: Int = 0)
data class EngineTask(val id: String, val task_type: String, val title: String, val provider: String, val status: String, val result: String? = null)
data class EngineStatus(val ok: Boolean, val metrics: EngineMetrics?, val recentTasks: List<EngineTask> = emptyList(), val error: String?)
data class RunRequest(val businessId: String, val provider: String, val taskType: String, val title: String, val instruction: String)
data class RunResponse(val ok: Boolean, val task: EngineTask?, val error: String?)

interface EngineApi {
    @POST("api/v1/login") suspend fun login(@Body request: LoginRequest): AuthResponse
    @GET("api/v1/me") suspend fun me(): MeResponse
    @GET("api/v1/engine/status") suspend fun status(@Query("businessId") businessId: String): EngineStatus
    @POST("api/v1/engine/run") suspend fun run(@Body request: RunRequest): RunResponse
}
private object ApiClient {
    fun create(): EngineApi {
        val auth = Interceptor { chain ->
            val builder = chain.request().newBuilder()
            TokenStore.read()?.let { builder.header("Authorization", "Bearer $it") }
            chain.proceed(builder.build())
        }
        val client = OkHttpClient.Builder().addInterceptor(auth).build()
        return Retrofit.Builder().baseUrl(BASE_URL).client(client)
            .addConverterFactory(GsonConverterFactory.create()).build().create(EngineApi::class.java)
    }
}

@Composable
private fun AutonomousScreen() {
    val api = remember { ApiClient.create() }
    val scope = rememberCoroutineScope()
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var business by remember { mutableStateOf<Business?>(null) }
    var provider by remember { mutableStateOf("openai") }
    var taskType by remember { mutableStateOf("business_analysis") }
    var instruction by remember { mutableStateOf("") }
    var status by remember { mutableStateOf<EngineStatus?>(null) }
    var result by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }

    fun refresh() {
        val id = business?.id ?: return
        scope.launch {
            try { status = api.status(id); error = "" }
            catch (e: Exception) { error = e.message ?: "Server bilan aloqa xatosi" }
        }
    }
    LaunchedEffect(Unit) {
        if (TokenStore.read() != null) {
            try {
                business = api.me().businesses.firstOrNull()
                refresh()
            } catch (_: Exception) { TokenStore.clear() }
        }
    }
    Surface(color = Color(0xFFF4F6FB), modifier = Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Text("BIZNES AI", color = Color(0xFF5264F5), fontWeight = FontWeight.ExtraBold, letterSpacing = 2.sp)
            Text("AUTONOMOUS ENGINE", fontSize = 25.sp, fontWeight = FontWeight.Black, color = Color(0xFF17243E))
            Text("Android va Render web bitta backend orqali ishlaydi.", color = Color(0xFF71809A), fontSize = 13.sp)
            if (business == null) {
                Card(shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Hisobga kirish", fontWeight = FontWeight.Bold)
                        OutlinedTextField(email, { email = it }, label = { Text("Email") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(password, { password = it }, label = { Text("Parol") }, modifier = Modifier.fillMaxWidth())
                        Button(onClick = {
                            busy = true; error = ""
                            scope.launch {
                                try {
                                    val auth = api.login(LoginRequest(email.trim(), password))
                                    val token = auth.accessToken ?: throw Exception(auth.error ?: "Kirish tokeni qaytmadi")
                                    TokenStore.save(token)
                                    business = api.me().businesses.firstOrNull() ?: throw Exception("Hisobda biznes topilmadi")
                                    status = api.status(business!!.id)
                                } catch (e: Exception) { TokenStore.clear(); error = e.message ?: "Kirish amalga oshmadi" }
                                finally { busy = false }
                            }
                        }, enabled = !busy, modifier = Modifier.fillMaxWidth()) { Text(if (busy) "ULANMOQDA..." else "KIRISH") }
                    }
                }
            } else {
                Card(shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(business!!.name, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                        Text("Server: biznes-ai.onrender.com", color = Color(0xFF71809A), fontSize = 12.sp)
                        Text("Tahlillar: ${status?.metrics?.total ?: 0}  ·  24 soat: ${status?.metrics?.last24h ?: 0}", fontWeight = FontWeight.SemiBold)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { refresh() }, modifier = Modifier.weight(1f)) { Text("Yangilash") }
                            OutlinedButton(onClick = { TokenStore.clear(); business = null; status = null }, modifier = Modifier.weight(1f)) { Text("Chiqish") }
                        }
                    }
                }
                Card(shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Yangi tahlil", fontWeight = FontWeight.Bold, fontSize = 17.sp)
                        OutlinedTextField(provider, { provider = it.trim().lowercase() }, label = { Text("AI: openai / gemini / claude / deepseek") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(taskType, { taskType = it.trim() }, label = { Text("Vazifa turi") }, modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(instruction, { instruction = it }, label = { Text("Topshiriq") }, minLines = 4, modifier = Modifier.fillMaxWidth())
                        Button(onClick = {
                            busy = true; error = ""; result = ""
                            scope.launch {
                                try {
                                    val response = api.run(RunRequest(business!!.id, provider, taskType, "Android AI tahlili", instruction))
                                    if (!response.ok) throw Exception(response.error ?: "Tahlil bajarilmadi")
                                    result = response.task?.result ?: "Natija qaytmadi"
                                    refresh()
                                } catch (e: Exception) { error = e.message ?: "Tahlil xatosi" }
                                finally { busy = false }
                            }
                        }, enabled = !busy && instruction.length >= 5, modifier = Modifier.fillMaxWidth()) {
                            Text(if (busy) "AI TAHLIL QILMOQDA..." else "TAHLILNI BOSHLASH")
                        }
                    }
                }
                if (result.isNotBlank()) Card(shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.padding(16.dp)) { Text("AI natijasi", fontWeight = FontWeight.Bold); Spacer(Modifier.height(8.dp)); Text(result, lineHeight = 21.sp) }
                }
                status?.recentTasks?.take(5)?.let { tasks -> Card(shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("Oxirgi topshiriqlar", fontWeight = FontWeight.Bold)
                        tasks.forEach { Text("• ${it.title} — ${it.status}", fontSize = 12.sp, color = Color(0xFF526078)) }
                    }
                } }
            }
            if (error.isNotBlank()) Text(error, color = Color(0xFFB42318), fontSize = 12.sp)
            Text("Xavfsizlik: bu versiya faqat tahlil va tavsiya beradi. Xarid, to‘lov, shartnoma yoki ishlab chiqarishni avtomatik boshlamaydi.", color = Color(0xFF71809A), fontSize = 11.sp)
        }
    }
}
