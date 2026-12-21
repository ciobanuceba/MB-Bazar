package com.x6887.companion
import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.widget.*
import java.util.UUID
class MainActivity: Activity() {
 override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState)
  val box=LinearLayout(this).apply { orientation=LinearLayout.VERTICAL; setPadding(32,48,32,32) }
  box.addView(TextView(this).apply { text="X6887 Smart Manager Companion\n\nএই অ্যাপটি Website-এর সঙ্গে নিরাপদ সংযোগের পরীক্ষামূলক সহায়ক।"; textSize=20f })
  val code=EditText(this).apply { hint="Website pairing code (6 digit)"; inputType=2 }
  box.addView(code)
  box.addView(Button(this).apply { text="Connect & Start"; setOnClickListener {
   val c=code.text.toString().filter{it.isDigit()}.take(6)
   if(c.length!=6){Toast.makeText(this@MainActivity,"৬ সংখ্যার pairing code দিন",Toast.LENGTH_SHORT).show();return@setOnClickListener}
   getSharedPreferences("bridge",0).edit().putString("pair_code",c).apply()
   startForegroundService(Intent(this@MainActivity,BridgeService::class.java))
   Toast.makeText(this@MainActivity,"Background connection শুরু হয়েছে",Toast.LENGTH_LONG).show()
  }})
  box.addView(TextView(this).apply { text="নোট: অ্যাপটি শুধু অনুমোদিত Settings shortcut চালায়। Debugging/OEM unlock/root/Factory reset স্বয়ংক্রিয়ভাবে করতে পারে না।" })
  setContentView(box)
 }
}