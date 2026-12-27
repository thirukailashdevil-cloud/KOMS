package com.koms.app.core.database

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import kotlinx.coroutines.flow.Flow
import javax.inject.Singleton

@Entity(tableName = "cached_dojos")
data class CachedDojoEntity(
    @PrimaryKey val id: String,
    val code: String,
    val name: String,
    val address: String,
    val city: String,
    val phone: String,
    val description: String,
    val trainingDays: String,
    val trainingTime: String,
)

@Entity(tableName = "cached_belt_levels")
data class CachedBeltLevelEntity(
    @PrimaryKey val id: String,
    val rankOrder: Int,
    val kyuDanLabel: String,
    val beltName: String,
    val colorHex: String,
    val textColorHex: String,
    val syllabusSummary: String,
)

/**
 * Safe idempotent offline attendance queue.
 * Records stay marked `PENDING_SYNC` until the server confirms persistence.
 */
@Entity(tableName = "pending_attendance")
data class PendingAttendanceEntity(
    @PrimaryKey val idempotencyKey: String,
    val sessionId: String,
    val studentId: String,
    val status: String,
    val notes: String?,
    val roleScope: String, // MASTER | SENIOR
    val createdAtEpochMs: Long,
    val syncState: String = "PENDING_SYNC",
)

@Dao
interface KomsDao {
    @Query("SELECT * FROM cached_dojos ORDER BY name ASC")
    fun observeDojos(): Flow<List<CachedDojoEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDojos(items: List<CachedDojoEntity>)

    @Query("SELECT * FROM cached_belt_levels ORDER BY rankOrder ASC")
    fun observeBelts(): Flow<List<CachedBeltLevelEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBelts(items: List<CachedBeltLevelEntity>)

    @Query("SELECT * FROM pending_attendance ORDER BY createdAtEpochMs DESC")
    fun observePendingAttendance(): Flow<List<PendingAttendanceEntity>>

    @Query("SELECT * FROM pending_attendance WHERE syncState = 'PENDING_SYNC'")
    suspend fun getPendingAttendance(): List<PendingAttendanceEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun enqueueAttendance(item: PendingAttendanceEntity)

    @Query("DELETE FROM pending_attendance WHERE idempotencyKey = :key")
    suspend fun deletePendingAttendance(key: String)

    @Query("DELETE FROM pending_attendance")
    suspend fun clearPendingAttendance()
}

@Database(
    entities = [CachedDojoEntity::class, CachedBeltLevelEntity::class, PendingAttendanceEntity::class],
    version = 1,
    exportSchema = false,
)
abstract class KomsDatabase : RoomDatabase() {
    abstract fun komsDao(): KomsDao
}

@Module
@InstallIn(SingletonComponent::class)
object DatabaseModule {
    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): KomsDatabase =
        Room.databaseBuilder(context, KomsDatabase::class.java, "koms_cache.db")
            .fallbackToDestructiveMigration(dropAllTables = true)
            .build()

    @Provides
    fun provideDao(db: KomsDatabase): KomsDao = db.komsDao()
}
