package com.x6887.companion
import android.app.*
import android.content.Intent
import android.os.IBinder
import android.provider.Settings
import okhttp3.*
import org.json.JSONObject
import java.util.concurrent.TimeUnit
class BridgeService: Service() {
 private val client=OkHttpClient.Builder().callTimeout(8,TimeUnit.SECONDS).build()
 private val relay="https://x6887-relay.onrender.com"
 private var token:String?=null
 private var running=true
 override fun onCreate(){super.onCreate(); val channel="x6887_bridge"
  if(android.os.Build.VERSION.SDK_INT>=26){getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(channel,"X6887 connection",NotificationManager.IMPORTANCE_LOW))}
  val n=Notification.Builder(this,channel).setContentTitle("X6887 Companion connected").setContentText("Website command connection active").setSmallIcon(android.R.drawable.stat_sys_upload).build()
  startForeground(41,n)
  Thread { loop() }.start()
 }
 private fun loop(){
  val code=getSharedPreferences("bridge",0).getString("pair_code","") ?: ""
  try {
   val body=JSONObject().put("code",code).put("deviceId",android.provider.Settings.Secure.getString(contentResolver,android.provider.Settings.Secure.ANDROID_ID))
   val req=Request.Builder().url("$relay/api/pair/start").post(body.toString().toRequestBody("application/json".toMediaType())).build()
   client.newCall(req).execute().use { r-> if(!r.isSuccessful)return; token=JSONObject(r.body!!.string()).getString("token") }
   val claim=Request.Builder().url("$relay/api/pair/claim").post(JSONObject().put("code",code).toString().toRequestBody("application/json".toMediaType())).build()
   client.newCall(claim).execute().use { r-> if(!r.isSuccessful)return; token=JSONObject(r.body!!.string()).getString("token") }
   while(running){ val t=token ?: break
    val poll=Request.Builder().url("$relay/api/device/poll").header("Authorization","Bearer $t").post("{}".toRequestBody("application/json".toMediaType())).build()
    client.newCall(poll).execute().use { r-> if(r.isSuccessful){val a=JSONObject(r.body!!.string()).getJSONArray("commands");for(i in 0 until a.length())runCommand(a.getJSONObject(i),t)} }
    Thread.sleep(2500)
   }
  }catch(_:Exception){}
 }
 private fun runCommand(c:JSONObject,t:String){
  val action=c.optString("action")
  val intent=when(action){
   "OPEN_DEVELOPER_SETTINGS"->Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS)
   "OPEN_APP_SETTINGS"->Intent(Settings.ACTION_APPLICATION_SETTINGS)
   "OPEN_BLUETOOTH_SETTINGS"->Intent(Settings.ACTION_BLUETOOTH_SETTINGS)
   "OPEN_WIFI_SETTINGS"->Intent(Settings.ACTION_WIFI_SETTINGS)
   else->null
  }
  val status=if(intent!=null)try{intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);startActivity(intent);"opened"}catch(e:Exception){"failed"} else "rejected"
  val body=JSONObject().put("id",c.optString("id")).put("status",status)
  val req=Request.Builder().url("$relay/api/device/result").header("Authorization","Bearer $t").post(body.toString().toRequestBody("application/json".toMediaType())).build()
  client.newCall(req).execute().close()
 }
 override fun onStartCommand(i:Intent?,f:Int,s:Int)=START_STICKY
 override fun onDestroy(){running=false;super.onDestroy()}
 override fun onBind(i:Intent?):IBinder?=null
}