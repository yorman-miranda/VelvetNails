import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../enviroment/enviroments.prod';

@Injectable({ providedIn: 'root' })
export class DiasSinAtencionService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/agenda/dias-cerrados`;

  obtenerTodos(): Observable<string[]> {
    return this.http.get<string[]>(this.url);
  }

  reemplazarTodos(fechas: string[]): Observable<string[]> {
    return this.http.put<string[]>(this.url, fechas);
  }
}
