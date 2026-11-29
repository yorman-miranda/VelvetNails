import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../enviroment/enviroments.prod';
import { DiasSinAtencionService } from './dias-sin-atencion.service';

describe('DiasSinAtencionService', () => {
  let service: DiasSinAtencionService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DiasSinAtencionService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('loads the shared closed dates from the API', () => {
    const fechas = ['2030-05-21'];

    service.obtenerTodos().subscribe((resultado) => {
      expect(resultado).toEqual(fechas);
    });

    httpTesting.expectOne(`${environment.apiUrl}/agenda/dias-cerrados`).flush(fechas);
  });

  it('replaces the shared closed dates through the API', () => {
    const fechas = ['2030-05-21'];

    service.reemplazarTodos(fechas).subscribe((resultado) => {
      expect(resultado).toEqual(fechas);
    });

    const request = httpTesting.expectOne(`${environment.apiUrl}/agenda/dias-cerrados`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(fechas);
    request.flush(fechas);
  });
});
